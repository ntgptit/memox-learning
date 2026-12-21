-- Prevent hidden style inheritance on brand-new section template groups, preserve question_contents on save-as-new, and block editing/trying/hard-deleting soft-deleted exams.
-- Safe to re-run (CREATE OR REPLACE FUNCTION).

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
    else
      -- A used group whose count or flags change becomes a new template with another name (Q26); a group with no id is new.
      if v_old.id is not null and lower(v_label) = lower(v_old.label) then
        raise exception 'the changed template group "%" needs a new name: exams already use the old one', v_old.label using errcode = '23514';
      end if;
      insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_passage,
        has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode, show_together)
      values (p_section, v_position, v_label, v_next, v_count, coalesce(v_item ->> 'instruction', v_old.instruction, ''),
        case when v_old.id is not null then v_old.has_example else false end,
        v_passage,
        case when v_old.id is not null then v_old.has_passage_image and v_passage else false end,
        case when v_old.id is not null then v_old.has_transcript else (v_section.skill = 'listening') end,
        v_content,
        case when v_old.id is not null and v_count = v_old.question_count then v_old.question_contents end,
        case when v_old.id is not null then v_old.option_kind else 'text' end,
        case when v_old.id is not null then v_old.option_columns else 1 end,
        case when v_old.id is not null then v_old.prompt_mode else 'shown' end,
        v_together);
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
  if lower(v_label) = lower(v_old.label) or exists (
    select 1 from public.exam_blueprint_groups where section_id = v_old.section_id and active and id <> p_id and lower(label) = lower(v_label)
  ) then
    raise exception 'a template group needs a name no active group of its section has' using errcode = '23514';
  end if;
  update public.exam_blueprint_groups set active = false where id = p_id;
  insert into public.exam_blueprint_groups (
    section_id, position, label, first_question, question_count, instruction, has_example, has_passage, has_passage_image, has_transcript,
    question_content, question_contents, option_kind, option_columns, prompt_mode, show_together)
  values (
    v_old.section_id, v_old.position, v_label,
    coalesce((p_group ->> 'first_question')::integer, v_old.first_question), coalesce((p_group ->> 'question_count')::integer, v_old.question_count),
    coalesce(p_group ->> 'instruction', v_old.instruction), coalesce((p_group ->> 'has_example')::boolean, v_old.has_example),
    coalesce((p_group ->> 'has_passage')::boolean, v_old.has_passage), coalesce((p_group ->> 'has_passage_image')::boolean, v_old.has_passage_image),
    coalesce((p_group ->> 'has_transcript')::boolean, v_old.has_transcript), coalesce(p_group ->> 'question_content', v_old.question_content),
    case when coalesce((p_group ->> 'question_count')::integer, v_old.question_count) = v_old.question_count then v_old.question_contents end,
    coalesce(p_group ->> 'option_kind', v_old.option_kind), coalesce((p_group ->> 'option_columns')::smallint, v_old.option_columns),
    coalesce(p_group ->> 'prompt_mode', v_old.prompt_mode), coalesce((p_group ->> 'show_together')::boolean, v_old.show_together))
  returning id into v_id;
  if not public.fc_exams_check_template_ranges(v_old.section_id) then
    raise exception 'the template groups of this section would no longer cover its questions in order' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('exam.group_template_saved_as_new', 'exam_blueprint_group', v_id::text);
  return v_id;
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_assert_exam_draft(p_id uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text;
  v_deleted_at timestamptz;
begin
  select status, deleted_at into v_status, v_deleted_at from public.exams where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  if v_deleted_at is not null then
    raise exception 'restore the deleted exam before editing it' using errcode = '23514';
  end if;
  if v_status <> 'draft' then
    raise exception 'only a draft exam can be edited; reopen it first' using errcode = '23514';
  end if;
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_start_trial(p_exam uuid, p_mode text, p_skill text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_exam public.exams;
  v_version public.exam_versions;
  v_built jsonb;
  v_transcripts jsonb;
  v_scale uuid;
  v_seconds integer;
  v_score integer;
  v_attempt public.exam_attempts;
  v_overdue_id uuid;
begin
  perform public.fc_exams_assert_exam_writable(p_exam);
  for v_overdue_id in
    select a.id from public.exam_attempts a
    where a.user_id = v_user and a.trial and a.status = 'in_progress' and a.mode = 'mock'
      and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_overdue_id, 'expired');
  end loop;
  if p_mode is null or p_mode not in ('practice', 'mock') or (p_mode = 'mock') <> (p_skill is null) then
    raise exception 'a mock attempt covers the whole exam; a practice attempt covers one section' using errcode = '22023';
  end if;
  -- One trial version per draft state, even when two tabs start at once.
  select * into v_exam from public.exams where id = p_exam for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  if v_exam.deleted_at is not null then
    raise exception 'restore the deleted exam before trying it' using errcode = '23514';
  end if;

  if v_exam.status = 'published' then
    select * into v_version from public.exam_versions where exam_id = p_exam and unpublished_at is null and not trial;
  else
    v_built := public.fc_exams_build_snapshot(p_exam);
    if jsonb_array_length(v_built -> 'question_ids') = 0 then
      raise exception 'the draft has no question to try' using errcode = '23514';
    end if;
    select id into v_scale from public.exam_scoring_scales where blueprint_id = v_exam.blueprint_id and version = 1;
    v_seconds := (select coalesce(sum((s ->> 'duration_seconds')::integer), 0) from jsonb_array_elements(v_built -> 'snapshot' -> 'sections') s);
    v_score := (select coalesce(sum((k.value ->> 'points')::integer), 0) from jsonb_each(v_built -> 'keys') k);
    if v_scale is null or v_seconds <= 0 or v_score <= 0 then
      raise exception 'the blueprint of the draft has no scale or no duration' using errcode = '23514';
    end if;
    v_transcripts := public.fc_exams_collect_transcripts(p_exam, v_built -> 'snapshot');
    select v.* into v_version
    from public.exam_versions v
    join public.exam_version_keys k on k.version_id = v.id
    left join public.exam_version_transcripts x on x.version_id = v.id
    where v.exam_id = p_exam and v.trial and v.blueprint_id = v_exam.blueprint_id and v.scale_id = v_scale
      and v.snapshot = v_built -> 'snapshot' and k.keys = v_built -> 'keys' and coalesce(x.transcripts, '{}'::jsonb) = v_transcripts
    order by v.published_at desc limit 1;
    if not found then
      insert into public.exam_versions (
        exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds,
        published_by, trial, unpublished_at
      ) values (
        p_exam, coalesce((select max(version) from public.exam_versions where exam_id = p_exam and not trial), 0) + 1,
        v_exam.blueprint_id, v_scale, v_built -> 'snapshot',
        array(select jsonb_array_elements_text(v_built -> 'question_ids')::uuid),
        array(select jsonb_array_elements_text(v_built -> 'media_ids')::uuid),
        jsonb_array_length(v_built -> 'question_ids'), v_score, v_seconds, v_user, true, now()
      )
      returning * into v_version;
      insert into public.exam_version_keys (version_id, keys) values (v_version.id, v_built -> 'keys');
    end if;
  end if;
  if v_version.id is null then
    raise exception 'the exam has no version to try' using errcode = '23514';
  end if;
  if p_skill is not null and not exists (select 1 from public.exam_version_index q where q.version_id = v_version.id and q.skill = p_skill) then
    raise exception 'the exam has no such section' using errcode = '22023';
  end if;

  select * into v_attempt from public.exam_attempts a
  where a.user_id = v_user and a.version_id = v_version.id and a.mode = p_mode and coalesce(a.skill, '') = coalesce(p_skill, '')
    and a.status = 'in_progress' and a.trial;
  if not found then
    perform public.fc_exams_assert_attempt_mode(p_exam, p_mode);
    insert into public.exam_attempts (user_id, version_id, mode, skill, deadline_at, trial)
    values (v_user, v_version.id, p_mode, p_skill, case when p_mode = 'mock' then now() + make_interval(secs => v_version.total_seconds) end, true)
    returning * into v_attempt;
  end if;
  return public.fc_exams_get_attempt_payload(v_attempt);
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_delete_exam(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- A system exam is deleted by an admin; a personal one by its owner (E30: even without the teacher role any more).
  if exists (select 1 from public.exams where id = p_id and (owner_user_id is not null or owner_org_id is not null)) then
    perform public.fc_exams_assert_exam_writable(p_id);
  else
    if not (select public.fc_accounts_check_permission('exams.delete')) then
      raise exception 'admin role required' using errcode = '42501';
    end if;
    if not exists (select 1 from public.exams where id = p_id) then
      raise exception 'unknown exam' using errcode = '22023';
    end if;
  end if;
  if exists (select 1 from public.exams where id = p_id and deleted_at is not null) then
    raise exception 'restore the deleted exam before permanently removing it' using errcode = '23514';
  end if;
  if exists (select 1 from public.exam_versions where exam_id = p_id and not trial) then
    raise exception 'an exam that was published is kept; unpublish it instead' using errcode = '23514';
  end if;
  -- Trial snapshots of the draft go with it (test data, docs/product/features/topik-exam-domain.md TPK-TRY-03).
  perform public.fc_exams_purge_trials(array(select id from public.exam_versions where exam_id = p_id and trial));
  delete from public.exams where id = p_id;
  perform public.fc_admin_write_audit('exam.deleted', 'exam', p_id::text);
end;
$$;
