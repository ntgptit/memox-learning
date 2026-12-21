alter table public.exam_blueprint_groups
  add column if not exists show_together boolean not null default false;

comment on column public.exam_blueprint_groups.show_together is 'true: show all questions of this group together on one screen (e.g. TOPIK II listening pairs 21~22..49~50).';

alter table public.question_groups
  add column if not exists show_together boolean not null default false;

comment on column public.question_groups.show_together is 'true: show all questions of this group together on one screen.';
CREATE OR REPLACE FUNCTION public.fc_exams_build_snapshot(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_base jsonb := public.fc_exams_build_snapshot_base(p_id);
  v_groups jsonb;
begin
  select coalesce(jsonb_agg(g.grp || jsonb_build_object(
      'instruction', gr.instruction,
      'example', gr.example,
      'show_together', gr.show_together,
      'format', jsonb_build_object(
        'code', 'exam', 'option_style', case gr.option_kind when 'text' then 'text' else 'image' end,
        'prompt_mode', gr.prompt_mode, 'option_kind', gr.option_kind),
      'questions', coalesce((
        select jsonb_agg(q.question || jsonb_build_object(
            'stem_boxes', to_jsonb(que.stem_boxes), 'option_columns', gr.option_columns, 'points', que.points) order by q.ord)
        from jsonb_array_elements(g.grp -> 'questions') with ordinality as q(question, ord)
        join public.questions que on que.id = (v_base -> 'keys' -> (q.question ->> 'ref') ->> 'question_id')::uuid), '[]'::jsonb)
    ) order by g.ord), '[]'::jsonb)
  into v_groups
  from jsonb_array_elements(v_base -> 'snapshot' -> 'groups') with ordinality as g(grp, ord)
  join public.exam_items i on i.exam_id = p_id and i.position = (g.grp ->> 'position')::integer
  join public.question_groups gr on gr.id = i.group_id;
  return v_base || jsonb_build_object('snapshot', (v_base -> 'snapshot') || jsonb_build_object('groups', v_groups));
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_save_group(p_exam uuid, p_id uuid, p_group jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_skill text;
  v_id uuid := p_id;
  v_media uuid;
  v_body text := btrim(coalesce(p_group ->> 'body', ''));
  v_source uuid;
  v_example jsonb := nullif(p_group -> 'example', 'null'::jsonb);
  v_template public.exam_blueprint_groups;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  if p_id is not null then
    perform public.fc_exams_assert_exam_group(p_exam, p_id);
    -- A group made from a template keeps the template's layout; its lead-in is the template's unless the exam words it differently.
    select tg.* into v_template from public.question_groups g join public.exam_blueprint_groups tg on tg.id = g.template_group_id where g.id = p_id;
  elsif exists (
    select 1 from public.exam_items i join public.question_groups g on g.id = i.group_id where i.exam_id = p_exam and g.template_group_id is not null
  ) then
    raise exception 'the groups of this exam follow its template' using errcode = '23514';
  end if;
  select * into v_exam from public.exams where id = p_exam;
  v_skill := (public.fc_exams_get_section(p_exam)).skill;
  v_media := case
    when v_exam.audio_mode = 'single' then v_exam.audio_media_id
    when v_exam.audio_mode = 'per_question' then null
    else nullif(p_group ->> 'media_id', '')::uuid
  end;
  if v_exam.audio_mode is distinct from 'single' then
    perform public.fc_exams_assert_exam_media(p_exam, v_media, case when v_skill = 'listening' then 'audio' else 'image' end);
  end if;
  perform public.fc_questions_assert_group_example(v_example);
  if public.fc_exams_check_personal(p_exam) then
    v_source := public.fc_content_get_self_authored_source_id();
  else
    v_source := coalesce(nullif(p_group ->> 'source_id', '')::uuid, public.fc_content_get_self_authored_source_id());
    if not exists (select 1 from public.content_sources where id = v_source and archived_at is null) then
      raise exception 'unknown or archived source' using errcode = '23503';
    end if;
  end if;
  if p_id is null then
    insert into public.question_groups (
      skill, kind, body, transcript, media_id, audio_start_ms, instruction, example, option_kind, option_columns, prompt_mode, show_together,
      source_id, owner_user_id, owner_org_id, created_by)
    values (
      v_skill, public.fc_exams_get_group_kind(v_skill, v_media, v_body), v_body, btrim(coalesce(p_group ->> 'transcript', '')), v_media,
      case when v_exam.audio_mode = 'single' then (p_group ->> 'audio_start_ms')::integer end,
      btrim(coalesce(p_group ->> 'instruction', '')), v_example,
      coalesce(p_group ->> 'option_kind', 'text'), coalesce((p_group ->> 'option_columns')::smallint, 1),
      coalesce(p_group ->> 'prompt_mode', 'shown'), coalesce((p_group ->> 'show_together')::boolean, false),
      v_source, v_exam.owner_user_id, v_exam.owner_org_id, (select auth.uid()))
    returning id into v_id;
    insert into public.exam_items (exam_id, position, group_id)
    values (p_exam, coalesce((select max(position) from public.exam_items where exam_id = p_exam), 0) + 1, v_id);
  else
    update public.question_groups
    set kind = public.fc_exams_get_group_kind(v_skill, v_media, v_body), body = v_body,
        transcript = btrim(coalesce(p_group ->> 'transcript', '')), media_id = v_media,
        audio_start_ms = case when v_exam.audio_mode = 'single' then (p_group ->> 'audio_start_ms')::integer end,
        -- A template group may carry a lead-in of its own (a round that worded it differently); a blank one goes back to the template's.
        instruction = case
          when v_template.id is null then btrim(coalesce(p_group ->> 'instruction', ''))
          when p_group ? 'instruction' then coalesce(nullif(btrim(p_group ->> 'instruction'), ''), v_template.instruction)
          else instruction
        end, example = v_example,
        option_kind = coalesce(v_template.option_kind, p_group ->> 'option_kind', 'text'),
        option_columns = coalesce(v_template.option_columns, (p_group ->> 'option_columns')::smallint, 1),
        prompt_mode = coalesce(v_template.prompt_mode, p_group ->> 'prompt_mode', 'shown'),
        show_together = coalesce(v_template.show_together, (p_group ->> 'show_together')::boolean, show_together),
        source_id = v_source, updated_at = now()
    where id = p_id;
  end if;
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.group_saved', 'question_group', v_id);
  return v_id;
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_apply_group_templates(p_exam uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_template record;
  v_group uuid;
  v_groups uuid[] := '{}';
  v_templates uuid[] := '{}';
  v_count integer;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_lock_exam(p_exam);
  select * into v_exam from public.exams where id = p_exam;
  if not exists (
    select 1 from public.exam_blueprint_groups g join public.exam_blueprint_sections s on s.id = g.section_id
    where s.blueprint_id = v_exam.blueprint_id and g.active
  ) then
    return 0;
  end if;
  if exists (
    select 1 from public.exam_blueprint_sections s
    where s.blueprint_id = v_exam.blueprint_id and exists (select 1 from public.exam_blueprint_groups g where g.section_id = s.id and g.active)
      and not public.fc_exams_check_template_ranges(s.id)
  ) then
    raise exception 'the template groups of this frame do not cover its questions in order' using errcode = '23514';
  end if;
  -- Applying twice changes nothing; an exam that already has groups of its own is not mixed with the template.
  if exists (
    select 1 from public.exam_items i join public.question_groups g on g.id = i.group_id where i.exam_id = p_exam and g.template_group_id is not null
  ) then
    return 0;
  end if;
  if exists (select 1 from public.exam_items where exam_id = p_exam) then
    raise exception 'the exam already has groups of its own' using errcode = '23514';
  end if;
  -- Groups first (none is linked yet, so the layout lock does not bite), then the links, then the blank questions the template counts.
  for v_template in
    select g.* from public.exam_blueprint_groups g join public.exam_blueprint_sections s on s.id = g.section_id
    where s.blueprint_id = v_exam.blueprint_id and g.active order by s.position, g.position
  loop
    v_group := public.fc_exams_save_group(p_exam, null, jsonb_build_object(
      'instruction', v_template.instruction, 'option_kind', v_template.option_kind,
      'option_columns', v_template.option_columns, 'prompt_mode', v_template.prompt_mode,
      'show_together', v_template.show_together));
    v_groups := v_groups || v_group;
    v_templates := v_templates || v_template.id;
  end loop;
  update public.question_groups g set template_group_id = x.template_id
  from unnest(v_groups, v_templates) as x(group_id, template_id)
  where g.id = x.group_id;
  for i in 1..cardinality(v_groups) loop
    select question_count into v_count from public.exam_blueprint_groups where id = v_templates[i];
    perform public.fc_exams_add_blank_questions(p_exam, v_groups[i], v_count, 4);
  end loop;
  return cardinality(v_groups);
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_get_authoring(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_section public.exam_blueprint_sections;
  v_offset integer;
begin
  perform public.fc_exams_assert_exam_writable(p_id);
  select * into v_exam from public.exams where id = p_id;
  v_section := public.fc_exams_get_section(p_id);
  -- Numbers are the paper's: an exam counts its questions from 1, the paper from the section's first number (TOPIK I reading: 31).
  v_offset := v_section.first_number - 1;
  return jsonb_build_object(
    'exam', jsonb_build_object(
      'id', v_exam.id, 'title', v_exam.title, 'code', v_exam.code, 'status', v_exam.status, 'audio_mode', v_exam.audio_mode,
      'audio_media', public.fc_exams_get_authoring_media(v_exam.audio_media_id),
      'personal', v_exam.owner_user_id is not null or v_exam.owner_org_id is not null,
      -- TPK-KIND-03: the kind, and whether it is locked (a version was published once).
      'kind', v_exam.kind,
      'kind_locked', exists (select 1 from public.exam_versions v where v.exam_id = v_exam.id and not v.trial)),
    'frame', (
      select jsonb_build_object(
        'format_code', f.code, 'format_name', f.name, 'skill', v_section.skill, 'question_count', v_section.question_count,
        'duration_seconds', v_section.duration_seconds, 'max_score', v_section.max_score, 'points', to_jsonb(v_section.points), 'first_number', v_section.first_number)
      from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id where b.id = v_exam.blueprint_id),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', g.id, 'template_group_id', g.template_group_id, 'position', i.position,
          'template', (
            select jsonb_build_object(
              'label', tg.label, 'question_count', tg.question_count, 'has_passage', tg.has_passage, 'has_passage_image', tg.has_passage_image,
              'has_transcript', tg.has_transcript, 'question_content', tg.question_content,
              'question_contents', to_jsonb(tg.question_contents), 'has_example', tg.has_example, 'instruction', tg.instruction,
              'show_together', tg.show_together)
            from public.exam_blueprint_groups tg where tg.id = g.template_group_id),
          'first_number', v_offset + 1 + coalesce((
            select count(*) from public.exam_items pi join public.questions pq on pq.group_id = pi.group_id
            where pi.exam_id = p_id and pi.position < i.position and pq.status <> 'retired'), 0),
          'instruction', g.instruction, 'example', g.example, 'body', g.body, 'transcript', g.transcript,
          'media', public.fc_exams_get_authoring_media(g.media_id), 'audio_start_ms', g.audio_start_ms,
          'option_kind', g.option_kind, 'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode,
          'show_together', g.show_together, 'source_id', g.source_id,
          'questions', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', q.id, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id), 'type', q.type, 'prompt', q.prompt,
                'stem_boxes', to_jsonb(q.stem_boxes), 'media', public.fc_exams_get_authoring_media(q.media_id), 'points', q.points,
                'options', coalesce((
                  select jsonb_agg(jsonb_build_object('body', o.body, 'media', public.fc_exams_get_authoring_media(o.media_id)) order by o.position)
                  from public.question_options o where o.question_id = q.id), '[]'::jsonb),
                'correct', case when q.type = 'mcq' then k.correct end,
                'accepted', case when q.type = 'fill' then k.correct end,
                'explanation', coalesce(k.explanation, ''),
                'tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.question_tags t where t.question_id = q.id), '[]'::jsonb))
              order by q.position)
            from public.questions q left join public.question_answer_keys k on k.question_id = q.id
            where q.group_id = g.id and q.status <> 'retired'), '[]'::jsonb))
        order by i.position)
      from public.exam_items i join public.question_groups g on g.id = i.group_id
      where i.exam_id = p_id), '[]'::jsonb));
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_list_group_templates(p_blueprint_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id) then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', g.id, 'position', g.position, 'label', g.label, 'first_question', g.first_question, 'question_count', g.question_count,
        'instruction', g.instruction, 'has_example', g.has_example, 'has_passage', g.has_passage, 'has_passage_image', g.has_passage_image,
        'has_transcript', g.has_transcript, 'question_content', g.question_content, 'option_kind', g.option_kind,
        'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode, 'show_together', g.show_together)
      order by s.position, g.position)
    from public.exam_blueprint_sections s
    join public.exam_blueprint_groups g on g.section_id = s.id and g.active
    where s.blueprint_id = p_blueprint_id
  ), '[]'::jsonb);
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id) then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', g.id, 'position', g.position, 'label', g.label, 'first_question', g.first_question, 'question_count', g.question_count,
        'instruction', g.instruction, 'has_example', g.has_example, 'has_passage', g.has_passage, 'has_passage_image', g.has_passage_image,
        'has_transcript', g.has_transcript, 'question_content', g.question_content, 'option_kind', g.option_kind,
        'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode, 'show_together', g.show_together,
        'section_id', s.id, 'skill', s.skill,
        'consistent', public.fc_exams_check_template_ranges(s.id),
        'used_by', (select count(*) from public.question_groups q where q.template_group_id = g.id))
      order by s.position, g.position)
    from public.exam_blueprint_sections s
    join public.exam_blueprint_groups g on g.section_id = s.id and g.active
    where s.blueprint_id = p_blueprint_id
  ), '[]'::jsonb);
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_blueprint_groups;
  v_label text := btrim(coalesce(p_group ->> 'label', ''));
  v_id uuid;
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
  select * into v_old from public.exam_blueprint_groups where id = p_id and active for update;
  if not found then
    raise exception 'unknown or inactive template group' using errcode = '23503';
  end if;
  -- A new template needs its own name: the old one keeps the name the exams made from it show.
  if lower(v_label) = lower(v_old.label) or exists (
    select 1 from public.exam_blueprint_groups where section_id = v_old.section_id and active and id <> p_id and lower(label) = lower(v_label)
  ) then
    raise exception 'a template group needs a name no active group of its section has' using errcode = '23514';
  end if;
  update public.exam_blueprint_groups set active = false where id = p_id;
  insert into public.exam_blueprint_groups (
    section_id, position, label, first_question, question_count, instruction, has_example, has_passage, has_passage_image, has_transcript,
    question_content, option_kind, option_columns, prompt_mode, show_together)
  values (
    v_old.section_id, v_old.position, v_label,
    coalesce((p_group ->> 'first_question')::integer, v_old.first_question), coalesce((p_group ->> 'question_count')::integer, v_old.question_count),
    coalesce(p_group ->> 'instruction', v_old.instruction), coalesce((p_group ->> 'has_example')::boolean, v_old.has_example),
    coalesce((p_group ->> 'has_passage')::boolean, v_old.has_passage), coalesce((p_group ->> 'has_passage_image')::boolean, v_old.has_passage_image),
    coalesce((p_group ->> 'has_transcript')::boolean, v_old.has_transcript), coalesce(p_group ->> 'question_content', v_old.question_content),
    coalesce(p_group ->> 'option_kind', v_old.option_kind), coalesce((p_group ->> 'option_columns')::smallint, v_old.option_columns),
    coalesce(p_group ->> 'prompt_mode', v_old.prompt_mode), coalesce((p_group ->> 'show_together')::boolean, v_old.show_together))
  returning id into v_id;
  -- The groups of a section have to keep covering its questions in order, or no new exam on this frame could make its groups: a change that breaks it is refused whole.
  if not public.fc_exams_check_template_ranges(v_old.section_id) then
    raise exception 'the template groups of this section would no longer cover its questions in order' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('exam.group_template_saved_as_new', 'exam_blueprint_group', v_id::text);
  return v_id;
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_save_frame(p_id uuid, p_frame jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_blueprints;
  v_old_section public.exam_blueprint_sections;
  v_format uuid;
  v_skill text;
  v_id uuid;
  v_section uuid;
  v_scale uuid;
  v_before jsonb;
  v_points integer[];
begin
  perform public.fc_accounts_assert_permission('exams.catalogue.manage');
  perform public.fc_exams_assert_frame_payload(p_frame);
  if jsonb_typeof(p_frame -> 'points') = 'array' then
    v_points := array(select x::text::integer from jsonb_array_elements(p_frame -> 'points') x);
  end if;

  if p_id is null then
    if coalesce(p_frame ->> 'format_id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'a new frame names its format' using errcode = '23503';
    end if;
    v_format := (p_frame ->> 'format_id')::uuid;
    v_skill := p_frame ->> 'skill';
    if v_skill is null or v_skill not in ('listening', 'reading') then
      raise exception 'a frame is for listening or reading (no authoring yet for writing or speaking)' using errcode = '22023';
    end if;
  else
    select * into v_old from public.exam_blueprints where id = p_id for update;
    if not found then
      raise exception 'unknown frame' using errcode = '22023';
    end if;
    if v_old.status = 'retired' then
      raise exception 'a retired frame is not edited' using errcode = '23514';
    end if;
    select * into v_old_section from public.exam_blueprint_sections where blueprint_id = p_id and position = 1;
    v_format := v_old.format_id;
    v_skill := v_old_section.skill;
    v_before := public.fc_exams_get_frame_snapshot(p_id);
  end if;

  -- The format row is locked so that two frames made at the same time take two versions.
  perform 1 from public.exam_formats where id = v_format for update;
  if not found then
    raise exception 'unknown format' using errcode = '23503';
  end if;

  if p_id is not null and v_old.status = 'draft' then
    -- The same sheet saved again changes nothing and writes no history (nor churns the synced bands).
    if v_before = v_before || jsonb_build_object(
        'edition', nullif(btrim(p_frame ->> 'edition'), ''), 'effective_from', to_jsonb((p_frame ->> 'effective_from')::date),
        'regulation_note', btrim(coalesce(p_frame ->> 'regulation_note', '')), 'question_count', (p_frame ->> 'question_count')::integer,
        'duration_seconds', (p_frame ->> 'duration_seconds')::integer, 'max_score', (p_frame ->> 'max_score')::integer,
        'first_number', (p_frame ->> 'first_number')::integer, 'points', to_jsonb(v_points),
        'bands', (select jsonb_agg(jsonb_build_object('level', (x ->> 'level')::integer, 'min_total', (x ->> 'min_total')::integer) order by (x ->> 'level')::integer)
          from jsonb_array_elements(p_frame -> 'bands') x)) then
      return p_id;
    end if;
    update public.exam_blueprints set edition = nullif(btrim(p_frame ->> 'edition'), ''), effective_from = (p_frame ->> 'effective_from')::date,
      regulation_note = btrim(coalesce(p_frame ->> 'regulation_note', '')), updated_at = now()
    where id = p_id;
    update public.exam_blueprint_sections set question_count = (p_frame ->> 'question_count')::integer, duration_seconds = (p_frame ->> 'duration_seconds')::integer,
      max_score = (p_frame ->> 'max_score')::integer, first_number = (p_frame ->> 'first_number')::integer, points = v_points
    where id = v_old_section.id;
    select id into v_scale from public.exam_scoring_scales where blueprint_id = p_id and version = 1;
    if v_scale is null then
      insert into public.exam_scoring_scales (blueprint_id) values (p_id) returning id into v_scale;
    end if;
    delete from public.exam_scoring_bands where scale_id = v_scale;
    insert into public.exam_scoring_bands (scale_id, level, min_total)
    select v_scale, (x ->> 'level')::integer, (x ->> 'min_total')::integer from jsonb_array_elements(p_frame -> 'bands') x;
    perform public.fc_admin_write_audit('exam.frame_updated', 'exam_blueprint', p_id::text, v_before, public.fc_exams_get_frame_snapshot(p_id));
    return p_id;
  end if;

  -- A new frame, or a new version of an active one (TPK-BPR-02: an active frame never changes; its draft exams keep it).
  insert into public.exam_blueprints (format_id, version, status, edition, effective_from, regulation_note, created_by)
  values (v_format, coalesce((select max(version) from public.exam_blueprints where format_id = v_format), 0) + 1, 'draft',
    nullif(btrim(p_frame ->> 'edition'), ''), (p_frame ->> 'effective_from')::date, btrim(coalesce(p_frame ->> 'regulation_note', '')), (select auth.uid()))
  returning id into v_id;
  insert into public.exam_blueprint_sections (blueprint_id, skill, position, question_count, duration_seconds, max_score, first_number, points)
  values (v_id, v_skill, 1, (p_frame ->> 'question_count')::integer, (p_frame ->> 'duration_seconds')::integer, (p_frame ->> 'max_score')::integer,
    (p_frame ->> 'first_number')::integer, v_points)
  returning id into v_section;
  insert into public.exam_scoring_scales (blueprint_id) values (v_id) returning id into v_scale;
  insert into public.exam_scoring_bands (scale_id, level, min_total)
  select v_scale, (x ->> 'level')::integer, (x ->> 'min_total')::integer from jsonb_array_elements(p_frame -> 'bands') x;
  if p_id is null then
    perform public.fc_admin_write_audit('exam.frame_created', 'exam_blueprint', v_id::text, null, public.fc_exams_get_frame_snapshot(v_id));
    return v_id;
  end if;
  insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_passage,
    has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode, show_together)
  select v_section, g.position, g.label, g.first_question, g.question_count, g.instruction, g.has_example, g.has_passage,
    g.has_passage_image, g.has_transcript, g.question_content, g.question_contents, g.option_kind, g.option_columns, g.prompt_mode, g.show_together
  from public.exam_blueprint_groups g where g.section_id = v_old_section.id and g.active;
  perform public.fc_admin_write_audit('exam.frame_versioned', 'exam_blueprint', v_id::text, v_before,
    public.fc_exams_get_frame_snapshot(v_id) || jsonb_build_object('from', p_id));
  return v_id;
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_section public.exam_blueprint_sections;
  v_status text;
  v_before jsonb;
  v_item jsonb;
  v_old public.exam_blueprint_groups;
  v_style public.exam_blueprint_groups;
  v_position integer := 0;
  v_next integer := 1;
  v_label text;
  v_count integer;
  v_passage boolean;
  v_content text;
  v_together boolean;
  v_used boolean;
  v_active uuid[];
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
  select * into v_section from public.exam_blueprint_sections where id = p_section;
  if not found then
    raise exception 'unknown section' using errcode = '23503';
  end if;
  select status into v_status from public.exam_blueprints where id = v_section.blueprint_id for update;
  if v_status = 'retired' then
    raise exception 'the template groups of a retired frame are not edited' using errcode = '23514';
  end if;

  if jsonb_typeof(p_groups) is distinct from 'array' or jsonb_array_length(p_groups) = 0 then
    raise exception 'the groups are a list of one group or more' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_groups) x
    where case when jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'label') = 'string' and jsonb_typeof(x -> 'question_count') = 'number'
        and (x ->> 'question_count') ~ '^\d{1,3}$' and jsonb_typeof(x -> 'has_passage') = 'boolean' and coalesce(x ->> 'question_content', '') in ('text', 'image')
        and coalesce(jsonb_typeof(x -> 'instruction'), 'null') in ('null', 'string') and coalesce(jsonb_typeof(x -> 'id'), 'null') in ('null', 'string')
      then char_length(btrim(x ->> 'label')) not between 1 and 40 or (x ->> 'question_count')::integer not between 1 and 100
        or char_length(coalesce(x ->> 'instruction', '')) > 500
      else true end
  ) then
    raise exception 'each group has a label of 1-40 characters, 1-100 questions, a passage flag and text or image questions' using errcode = '22023';
  end if;
  if (select count(distinct lower(btrim(x ->> 'label'))) from jsonb_array_elements(p_groups) x) <> jsonb_array_length(p_groups)
    or (select count(x ->> 'id') - count(distinct x ->> 'id') from jsonb_array_elements(p_groups) x) <> 0
    or exists (
      select 1 from jsonb_array_elements(p_groups) x
      where x ->> 'id' is not null and not exists (
        select 1 from public.exam_blueprint_groups g where g.id::text = x ->> 'id' and g.section_id = p_section and g.active)
    ) then
    raise exception 'the labels differ, and each group named is an active group of this section, once' using errcode = '22023';
  end if;
  if (select sum((x ->> 'question_count')::integer) from jsonb_array_elements(p_groups) x) <> v_section.question_count then
    raise exception 'the groups must add up to the % questions of the section', v_section.question_count using errcode = '23514';
  end if;

  perform 1 from public.exam_blueprint_groups where section_id = p_section and active for update;
  -- The same groups saved again change nothing and write no history.
  if (select jsonb_agg(jsonb_build_object('id', g.id::text, 'label', g.label, 'question_count', g.question_count, 'has_passage', g.has_passage,
        'question_content', g.question_content, 'instruction', g.instruction, 'show_together', g.show_together) order by g.position)
      from public.exam_blueprint_groups g where g.section_id = p_section and g.active)
    = (select jsonb_agg(jsonb_build_object('id', x.item ->> 'id', 'label', btrim(x.item ->> 'label'), 'question_count', (x.item ->> 'question_count')::integer,
        'has_passage', (x.item ->> 'has_passage')::boolean, 'question_content', x.item ->> 'question_content',
        'instruction', coalesce(x.item ->> 'instruction', (select g.instruction from public.exam_blueprint_groups g where g.id::text = x.item ->> 'id')),
        'show_together', coalesce((x.item ->> 'show_together')::boolean, (select g.show_together from public.exam_blueprint_groups g where g.id::text = x.item ->> 'id'), false)) order by x.n)
      from jsonb_array_elements(p_groups) with ordinality as x(item, n)) then
    return jsonb_array_length(p_groups);
  end if;
  v_before := (select jsonb_agg(jsonb_build_object('label', label, 'first_question', first_question, 'question_count', question_count) order by position)
    from public.exam_blueprint_groups where section_id = p_section and active);
  select * into v_style from public.exam_blueprint_groups where section_id = p_section and active order by position limit 1;

  v_active := array(select id from public.exam_blueprint_groups where section_id = p_section and active);
  -- Every active group steps aside first, so the one-active-group-per-position index does not stand in the way of the new order.
  update public.exam_blueprint_groups set active = false where id = any(v_active);
  -- A group left out goes when no exam uses it, and stays out of use when one does (its exams keep reading it).
  delete from public.exam_blueprint_groups g
  where g.id = any(v_active)
    and g.id::text not in (select x ->> 'id' from jsonb_array_elements(p_groups) x where x ->> 'id' is not null)
    and not exists (select 1 from public.question_groups q where q.template_group_id = g.id);

  for v_item in select x from jsonb_array_elements(p_groups) x loop
    v_position := v_position + 1;
    v_label := btrim(v_item ->> 'label');
    v_count := (v_item ->> 'question_count')::integer;
    v_passage := (v_item ->> 'has_passage')::boolean;
    v_content := v_item ->> 'question_content';
    v_old := null;
    if v_item ->> 'id' is not null then
      select * into v_old from public.exam_blueprint_groups where id = (v_item ->> 'id')::uuid;
    end if;
    v_together := coalesce((v_item ->> 'show_together')::boolean, v_old.show_together, false);
    v_used := v_old.id is not null and exists (select 1 from public.question_groups q where q.template_group_id = v_old.id);
    if v_old.id is not null and not (v_used and (v_count, v_passage, v_content, v_together) is distinct from (v_old.question_count, v_old.has_passage, v_old.question_content, v_old.show_together)) then
      -- No exam uses it, or only its place, name or lead-in change (those were editable on a used template before, Q16).
      update public.exam_blueprint_groups set active = true, position = v_position, first_question = v_next, label = v_label,
        instruction = coalesce(v_item ->> 'instruction', v_old.instruction), question_count = v_count, has_passage = v_passage,
        has_passage_image = v_old.has_passage_image and v_passage, question_content = v_content,
        question_contents = case when v_count = v_old.question_count then v_old.question_contents end,
        show_together = v_together
      where id = v_old.id;
      v_style := v_old;
    else
      -- A used group whose count or flags change becomes a new template with another name (Q26); a group with no id is new.
      if v_old.id is not null and lower(v_label) = lower(v_old.label) then
        raise exception 'the changed template group "%" needs a new name: exams already use the old one', v_old.label using errcode = '23514';
      end if;
      if v_old.id is not null then
        v_style := v_old;
      end if;
      insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_passage,
        has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode, show_together)
      values (p_section, v_position, v_label, v_next, v_count, coalesce(v_item ->> 'instruction', v_old.instruction, ''), coalesce(v_style.has_example, false), v_passage,
        coalesce(v_style.has_passage_image, false) and v_passage, coalesce(v_style.has_transcript, false), v_content,
        case when v_count = v_old.question_count then v_old.question_contents end,
        coalesce(v_style.option_kind, 'text'), coalesce(v_style.option_columns, 1), coalesce(v_style.prompt_mode, 'shown'), v_together);
    end if;
    v_next := v_next + v_count;
  end loop;

  if not public.fc_exams_check_template_ranges(p_section) then
    raise exception 'the template groups of this section would no longer cover its questions in order' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('exam.section_templates_saved', 'exam_blueprint_section', p_section::text, jsonb_build_object('groups', v_before),
    jsonb_build_object('groups', (select jsonb_agg(jsonb_build_object('label', label, 'first_question', first_question, 'question_count', question_count) order by position)
      from public.exam_blueprint_groups where section_id = p_section and active)));
  return v_position;
end;
$$;

-- Seed TOPIK II listening paired groups (21~22 .. 49~50) and backfill existing question_groups + published snapshots.
update public.exam_blueprint_groups g
set show_together = true
from public.exam_blueprint_sections s
join public.exam_blueprints b on b.id = s.blueprint_id
join public.exam_formats f on f.id = b.format_id
where g.section_id = s.id
  and f.code = 'topik-ii'
  and s.skill = 'listening'
  and g.first_question >= 21
  and g.question_count >= 2;

update public.question_groups q
set show_together = true
from public.exam_blueprint_groups g
where q.template_group_id = g.id
  and g.show_together = true
  and q.show_together = false;

do $$
begin
  perform set_config('lock_timeout', '5s', true);
  alter table public.exam_version_contents disable trigger exam_version_contents_immutable;
  with numbered as (
    select c.version_id, grp, ord,
      coalesce((c.snapshot #>> '{sections,0,first_number}')::integer, 1)
        + coalesce(sum(jsonb_array_length(grp -> 'questions')) over (
          partition by c.version_id order by ord rows between unbounded preceding and 1 preceding), 0) as first_question
    from public.exam_version_contents c
    join public.exam_versions v on v.id = c.version_id
    join public.exams e on e.id = v.exam_id
    join public.exam_blueprints b on b.id = e.blueprint_id
    join public.exam_formats f on f.id = b.format_id
    cross join lateral jsonb_array_elements(c.snapshot -> 'groups') with ordinality as elem(grp, ord)
    where f.code = 'topik-ii' and jsonb_typeof(c.snapshot -> 'groups') = 'array'
  ), patched as (
    select version_id, jsonb_agg(case
      when grp ->> 'skill' = 'listening' and first_question >= 21 and jsonb_array_length(grp -> 'questions') >= 2
      then grp || '{"show_together": true}'::jsonb else grp end order by ord) as groups
    from numbered group by version_id
  )
  update public.exam_version_contents c
  set snapshot = jsonb_set(c.snapshot, '{groups}', p.groups)
  from patched p
  where c.version_id = p.version_id and c.snapshot -> 'groups' is distinct from p.groups;
  alter table public.exam_version_contents enable trigger exam_version_contents_immutable;
end;
$$;
