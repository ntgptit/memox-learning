-- P5 5a-2: the gates of the exam frame routines added by P4b (#797) ask for a permission instead of a role name (design, inventory).
-- exams.templates.manage replaces the admin role (save, delete, set the status of a frame, save the section templates); exams.edit replaces
-- the content editor role (list the frames). supabase/tests/sql/support/permission-matrix.expected must match cell for cell.
-- Routines: fc_exams_delete_frame, fc_exams_list_frames_manage, fc_exams_save_frame, fc_exams_save_section_templates, fc_exams_set_frame_status.
-- Rollback plan: re-run these routines from supabase/schemas at commit 6bcfa863d (before this change).
CREATE OR REPLACE FUNCTION public.fc_exams_delete_frame(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_frame public.exam_blueprints;
  v_before jsonb;
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
  select * into v_frame from public.exam_blueprints where id = p_id for update;
  if not found then
    raise exception 'unknown frame' using errcode = '22023';
  end if;
  if v_frame.status <> 'draft'
    or exists (select 1 from public.exams where blueprint_id = p_id)
    or exists (select 1 from public.exam_versions where blueprint_id = p_id) then
    raise exception 'only a draft frame no exam uses is deleted; retire an active one' using errcode = '23514';
  end if;
  v_before := public.fc_exams_get_frame_snapshot(p_id);
  delete from public.exam_blueprints where id = p_id;
  perform public.fc_admin_write_audit('exam.frame_deleted', 'exam_blueprint', p_id::text, v_before, null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_frame(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_frame(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_frame(p_id uuid) is '
domain: exams
primary_entity: frame
purpose: Admin deletes a draft frame no exam uses, with its section, template groups and scale
reads: exam_blueprints, exams, exam_versions
writes: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_frames_manage() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  return coalesce((
    select jsonb_agg(public.fc_exams_get_frame_snapshot(b.id) || jsonb_build_object(
        'format_code', f.code, 'format_name', f.name, 'delivery', f.delivery, 'level_name', f.level_name, 'type_name', t.name,
        'section_id', s.id,
        'group_count', (select count(*) from public.exam_blueprint_groups g where g.section_id = s.id and g.active),
        'consistent', s.id is not null and public.fc_exams_check_template_ranges(s.id),
        'exam_count', (select count(*) from public.exams e where e.blueprint_id = b.id),
        'published_count', (select count(*) from public.exam_versions v where v.blueprint_id = b.id))
      order by f.code, f.delivery, s.skill, b.edition nulls first, b.version desc)
    from public.exam_blueprints b
    join public.exam_formats f on f.id = b.format_id
    left join public.exam_types t on t.id = f.type_id
    left join public.exam_blueprint_sections s on s.blueprint_id = b.id and s.position = 1
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_frames_manage() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_frames_manage() TO authenticated;

comment on function public.fc_exams_list_frames_manage() is '
domain: exams
primary_entity: frame
purpose: List every frame of every status with its format, section, scale, template groups and how many exams use it (admin, editor)
reads: exam_blueprints, exam_formats, exam_types, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands, exams, exam_versions
writes: none
access: authenticated
sync_impact: none
';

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
  perform public.fc_accounts_assert_permission('exams.templates.manage');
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
    has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode)
  select v_section, g.position, g.label, g.first_question, g.question_count, g.instruction, g.has_example, g.has_passage,
    g.has_passage_image, g.has_transcript, g.question_content, g.question_contents, g.option_kind, g.option_columns, g.prompt_mode
  from public.exam_blueprint_groups g where g.section_id = v_old_section.id and g.active;
  perform public.fc_admin_write_audit('exam.frame_versioned', 'exam_blueprint', v_id::text, v_before,
    public.fc_exams_get_frame_snapshot(v_id) || jsonb_build_object('from', p_id));
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_frame(p_id uuid, p_frame jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_frame(p_id uuid, p_frame jsonb) TO authenticated;

comment on function public.fc_exams_save_frame(p_id uuid, p_frame jsonb) is '
domain: exams
primary_entity: frame
purpose: Admin makes a draft frame, edits a draft in place, or saves an active frame as a draft of its next version with its template groups (TPK-BPR-02/03)
reads: exam_blueprints, exam_blueprint_sections, exam_formats, exam_blueprint_groups, exam_scoring_scales
writes: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands, admin_audit_logs
access: authenticated
sync_impact: exam_scoring_scales and exam_scoring_bands rows of the global_exam_catalogue stream (new frames only)
';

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
        'question_content', g.question_content, 'instruction', g.instruction) order by g.position)
      from public.exam_blueprint_groups g where g.section_id = p_section and g.active)
    = (select jsonb_agg(jsonb_build_object('id', x.item ->> 'id', 'label', btrim(x.item ->> 'label'), 'question_count', (x.item ->> 'question_count')::integer,
        'has_passage', (x.item ->> 'has_passage')::boolean, 'question_content', x.item ->> 'question_content',
        'instruction', coalesce(x.item ->> 'instruction', (select g.instruction from public.exam_blueprint_groups g where g.id::text = x.item ->> 'id'))) order by x.n)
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
    v_used := v_old.id is not null and exists (select 1 from public.question_groups q where q.template_group_id = v_old.id);
    if v_old.id is not null and not (v_used and (v_count, v_passage, v_content) is distinct from (v_old.question_count, v_old.has_passage, v_old.question_content)) then
      -- No exam uses it, or only its place, name or lead-in change (those were editable on a used template before, Q16).
      update public.exam_blueprint_groups set active = true, position = v_position, first_question = v_next, label = v_label,
        instruction = coalesce(v_item ->> 'instruction', v_old.instruction), question_count = v_count, has_passage = v_passage,
        has_passage_image = v_old.has_passage_image and v_passage, question_content = v_content,
        question_contents = case when v_count = v_old.question_count then v_old.question_contents end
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
        has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode)
      values (p_section, v_position, v_label, v_next, v_count, coalesce(v_item ->> 'instruction', v_old.instruction, ''), coalesce(v_style.has_example, false), v_passage,
        coalesce(v_style.has_passage_image, false) and v_passage, coalesce(v_style.has_transcript, false), v_content,
        case when v_count = v_old.question_count then v_old.question_contents end,
        coalesce(v_style.option_kind, 'text'), coalesce(v_style.option_columns, 1), coalesce(v_style.prompt_mode, 'shown'));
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

REVOKE ALL ON FUNCTION public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) TO authenticated;

comment on function public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) is '
domain: exams
primary_entity: group_template
purpose: Admin saves the order, labels, counts and flags of the template groups of one section at once; ranges follow the order, a used group that changes count or flags becomes a new named template (Q19b, Q26)
reads: exam_blueprint_sections, exam_blueprints, exam_blueprint_groups, question_groups
writes: exam_blueprint_groups, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_set_frame_status(p_id uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_frame public.exam_blueprints;
  v_section public.exam_blueprint_sections;
  v_replaced uuid[] := '{}';
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
  select * into v_frame from public.exam_blueprints where id = p_id for update;
  if not found then
    raise exception 'unknown frame' using errcode = '22023';
  end if;
  if v_frame.status = p_status then
    return;
  end if;
  if (v_frame.status, p_status) not in (('draft', 'active'), ('active', 'retired')) then
    raise exception 'a % frame cannot become %', v_frame.status, coalesce(p_status, 'nothing') using errcode = '23514';
  end if;
  if p_status = 'active' then
    select * into v_section from public.exam_blueprint_sections where blueprint_id = p_id and position = 1;
    perform public.fc_exams_assert_frame_payload(public.fc_exams_get_frame_snapshot(p_id));
    -- The new-exam flow only offers frames whose template groups cover the section in order.
    if v_section.id is null or not public.fc_exams_check_template_ranges(v_section.id) then
      raise exception 'the template groups of the frame must cover its questions in order before it is activated' using errcode = '23514';
    end if;
    -- One active frame per format, skill and edition: the newest replaces the ones before (TPK-BPR-02); exams made on them keep them.
    -- The format row is locked (after the frame, the order fc_exams_save_frame takes too) so that two activations of the same frame at once
    -- run one after the other and the second sees the first as active.
    perform 1 from public.exam_formats where id = v_frame.format_id for update;
    with replaced as (
      update public.exam_blueprints b set status = 'retired', updated_at = now()
      from public.exam_blueprint_sections s
      where s.blueprint_id = b.id and s.position = 1 and b.format_id = v_frame.format_id and b.status = 'active' and b.id <> p_id
        and s.skill = v_section.skill and b.edition is not distinct from v_frame.edition
      returning b.id
    )
    select coalesce(array_agg(id), '{}') into v_replaced from replaced;
  end if;
  update public.exam_blueprints set status = p_status, updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.frame_status_changed', 'exam_blueprint', p_id::text,
    jsonb_build_object('status', v_frame.status), jsonb_build_object('status', p_status, 'replaced', to_jsonb(v_replaced)));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_set_frame_status(p_id uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_set_frame_status(p_id uuid, p_status text) TO authenticated;

comment on function public.fc_exams_set_frame_status(p_id uuid, p_status text) is '
domain: exams
primary_entity: frame
purpose: Admin activates a checked draft frame (it replaces the active one of the same format, skill and edition) or retires an active frame (TPK-BPR-02/03)
reads: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands
writes: exam_blueprints, admin_audit_logs
access: authenticated
sync_impact: none
';
