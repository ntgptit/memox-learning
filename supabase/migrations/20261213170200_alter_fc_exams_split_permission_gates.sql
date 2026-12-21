-- Exam gates of the Q7 split (P5 design section 12): delete and restore move to exams.delete, the report to exams.reports.view,
-- exam types, formats and frames to exams.catalogue.manage. Publish and unpublish keep exams.publish; group templates keep exams.templates.manage.
-- Rollback plan: re-run the bodies of the previous migrations of these routines (20261213140000… P5 gates, 20261213110000… P4b frames).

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
  if exists (select 1 from public.exam_versions where exam_id = p_id and not trial) then
    raise exception 'an exam that was published is kept; unpublish it instead' using errcode = '23514';
  end if;
  -- Trial snapshots of the draft go with it (test data, docs/product/features/topik-exam-domain.md TPK-TRY-03).
  perform public.fc_exams_purge_trials(array(select id from public.exam_versions where exam_id = p_id and trial));
  delete from public.exams where id = p_id;
  perform public.fc_admin_write_audit('exam.deleted', 'exam', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_delete_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_delete_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_delete_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Delete exam
reads: exams, exam_versions
writes: exams
access: authenticated
sync_impact: exams
';

CREATE OR REPLACE FUNCTION public.fc_exams_soft_delete_exams(p_ids uuid[]) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  if not (select public.fc_accounts_check_permission('exams.delete')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 100 then
    raise exception 'between 1 and 100 exams at a time' using errcode = '22023';
  end if;
  -- Soft delete (TASK exam table): the row and its versions stay; an exam with a live version is skipped (unpublish it first), as is one already deleted.
  -- Rows are locked in id order so two bulk calls cannot deadlock; a row that does not qualify is skipped, and the count says how many changed.
  for v_id in
    select e.id from public.exams e
    where e.id = any(p_ids) and e.owner_user_id is null and e.owner_org_id is null and e.deleted_at is null
      and not exists (select 1 from public.exam_versions v where v.exam_id = e.id and not v.trial and v.unpublished_at is null)
    order by e.id for update
  loop
    update public.exams set deleted_at = now(), updated_at = now() where id = v_id;
    perform public.fc_admin_write_audit('exam.soft_deleted', 'exam', v_id::text);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_soft_delete_exams(p_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_soft_delete_exams(p_ids uuid[]) TO authenticated;

comment on function public.fc_exams_soft_delete_exams(p_ids uuid[]) is '
domain: exams
primary_entity: exams
purpose: Soft delete system exams in bulk (skips live and already deleted ones), returning how many were deleted
reads: exams, exam_versions
writes: exams
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_restore_exams(p_ids uuid[]) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  if not (select public.fc_accounts_check_permission('exams.delete')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 100 then
    raise exception 'between 1 and 100 exams at a time' using errcode = '22023';
  end if;
  -- Restore the exams that were soft deleted; one that is not deleted is skipped.
  -- Rows are locked in id order so two bulk calls cannot deadlock; a row that does not qualify is skipped, and the count says how many changed.
  for v_id in
    select e.id from public.exams e
    where e.id = any(p_ids) and e.owner_user_id is null and e.owner_org_id is null and e.deleted_at is not null
    order by e.id for update
  loop
    update public.exams set deleted_at = null, updated_at = now() where id = v_id;
    perform public.fc_admin_write_audit('exam.restored', 'exam', v_id::text);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_restore_exams(p_ids uuid[]) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_restore_exams(p_ids uuid[]) TO authenticated;

comment on function public.fc_exams_restore_exams(p_ids uuid[]) is '
domain: exams
primary_entity: exams
purpose: Restore soft deleted system exams in bulk, returning how many were restored
reads: exams, exam_versions
writes: exams
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_get_exam_report(p_exam uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('exams.reports.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'version_id', v.id, 'version', v.version, 'unpublished_at', v.unpublished_at,
      -- The paper's number of q1 (TOPIK I reading: 31): the screen numbers the refs from it.
      'first_number', public.fc_exams_get_paper_number(v.snapshot, 1),
      'attempts', a.attempts, 'finished', a.finished, 'mock_finished', a.mock_finished, 'practice_finished', a.practice_finished,
      'average_score', a.average_score, 'best_score', a.best_score,
      'questions', coalesce((
        select jsonb_object_agg(d.ref, jsonb_build_object('answered', d.answered, 'correct', d.correct))
        from (
          select e ->> 'ref' as ref,
            count(*) filter (where (e ->> 'answered')::boolean) as answered,
            count(*) filter (where (e ->> 'correct')::boolean) as correct
          from public.exam_attempts t
          join public.exam_results r on r.attempt_id = t.id
          cross join lateral jsonb_array_elements(r.detail) e
          where t.version_id = v.id and not t.trial
          group by e ->> 'ref'
        ) d
      ), '{}'::jsonb)
    ) order by v.version desc)
    from public.exam_versions v
    cross join lateral (
      select count(t.id) as attempts,
        count(r.attempt_id) as finished,
        count(r.attempt_id) filter (where t.mode = 'mock') as mock_finished,
        count(r.attempt_id) filter (where t.mode = 'practice') as practice_finished,
        round(avg(r.total_score) filter (where t.mode = 'mock' and t.skill is null), 1) as average_score,
        max(r.total_score) filter (where t.mode = 'mock' and t.skill is null) as best_score
      from public.exam_attempts t
      left join public.exam_results r on r.attempt_id = t.id
      where t.version_id = v.id and not t.trial
    ) a
    where v.exam_id = p_exam and not v.trial
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_exam_report(p_exam uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_exam_report(p_exam uuid) TO authenticated;

comment on function public.fc_exams_get_exam_report(p_exam uuid) is '
domain: exams
primary_entity: exam_report
purpose: Get exam report
reads: exam_attempts, exam_results, exam_versions
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_types;
  v_name text := btrim(coalesce(p_name, ''));
  v_active boolean := coalesce(p_active, false);
  v_id uuid;
begin
  perform public.fc_accounts_assert_permission('exams.catalogue.manage');
  if char_length(v_name) not between 1 and 80 or p_sort_order is null or p_sort_order < 1 then
    raise exception 'an exam type needs a name of 1 to 80 characters and an order above 0' using errcode = '22023';
  end if;

  if p_id is null then
    if p_code is null or p_code !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_code) > 32 then
      raise exception 'an exam type code is lowercase letters and digits joined by single hyphens, at most 32' using errcode = '22023';
    end if;
    if exists (select 1 from public.exam_types where code = p_code) then
      raise exception 'an exam type with this code exists' using errcode = '23505';
    end if;
    insert into public.exam_types (code, name, sort_order, active) values (p_code, v_name, p_sort_order, v_active) returning id into v_id;
    perform public.fc_admin_write_audit('exam.type_created', 'exam_type', v_id::text, null,
      jsonb_build_object('code', p_code, 'name', v_name, 'sort_order', p_sort_order, 'active', v_active));
    return v_id;
  end if;

  select * into v_old from public.exam_types where id = p_id for update;
  if not found then
    raise exception 'unknown exam type' using errcode = '22023';
  end if;
  -- The code is what migrations and exam codes find a type by, so it never changes.
  if p_code is not null and p_code <> v_old.code then
    raise exception 'the code of an exam type is fixed' using errcode = '23514';
  end if;
  if (v_old.name, v_old.sort_order, v_old.active) = (v_name, p_sort_order, v_active) then
    return p_id;
  end if;
  update public.exam_types set name = v_name, sort_order = p_sort_order, active = v_active where id = p_id;
  perform public.fc_admin_write_audit('exam.type_updated', 'exam_type', p_id::text,
    jsonb_build_object('code', v_old.code, 'name', v_old.name, 'sort_order', v_old.sort_order, 'active', v_old.active),
    jsonb_build_object('code', v_old.code, 'name', v_name, 'sort_order', p_sort_order, 'active', v_active));
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) TO authenticated;

comment on function public.fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) is '
domain: exams
primary_entity: exam_type
purpose: Admin adds an exam type or changes its name, order and use; the code is fixed once made (TPK-BPR-05)
reads: exam_types
writes: exam_types, admin_audit_logs
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_formats;
  v_type public.exam_types;
  v_name text := btrim(coalesce(p_name, ''));
  v_level_name text := nullif(btrim(coalesce(p_level_name, '')), '');
  v_active boolean := coalesce(p_active, false);
  v_code text;
  v_id uuid;
begin
  perform public.fc_accounts_assert_permission('exams.catalogue.manage');
  if char_length(v_name) not between 1 and 80 then
    raise exception 'an exam format needs a name of 1 to 80 characters' using errcode = '22023';
  end if;

  if p_id is null then
    select * into v_type from public.exam_types where id = p_type_id;
    if not found then
      raise exception 'unknown exam type' using errcode = '23503';
    end if;
    if (p_level_code is null) <> (v_level_name is null)
      or (p_level_code is not null and (p_level_code !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_level_code) > 16 or char_length(v_level_name) > 40)) then
      raise exception 'a level has both a code (lowercase, at most 16) and a name (at most 40), or neither' using errcode = '22023';
    end if;
    if p_delivery is null or p_delivery not in ('pbt', 'ibt') then
      raise exception 'the delivery is pbt (paper) or ibt (computer)' using errcode = '22023';
    end if;
    v_code := v_type.code || coalesce('-' || p_level_code, '');
    if char_length(v_code) > 32 then
      raise exception 'the format code made from the type and the level is longer than 32' using errcode = '22023';
    end if;
    if exists (select 1 from public.exam_formats where code = v_code and delivery = p_delivery)
      or exists (select 1 from public.exam_formats where type_id = p_type_id and coalesce(level_code, '') = coalesce(p_level_code, '') and delivery = p_delivery) then
      raise exception 'this exam, level and delivery has a format' using errcode = '23505';
    end if;
    insert into public.exam_formats (code, delivery, name, active, type_id, level_code, level_name)
    values (v_code, p_delivery, v_name, v_active, p_type_id, p_level_code, v_level_name)
    returning id into v_id;
    perform public.fc_admin_write_audit('exam.format_created', 'exam_format', v_id::text, null,
      jsonb_build_object('code', v_code, 'delivery', p_delivery, 'name', v_name, 'level_name', v_level_name, 'active', v_active));
    return v_id;
  end if;

  select * into v_old from public.exam_formats where id = p_id for update;
  if not found then
    raise exception 'unknown exam format' using errcode = '22023';
  end if;
  -- The type, level and delivery make the code that migrations and exam codes find a format by: they never change.
  if (p_type_id is not null and p_type_id is distinct from v_old.type_id)
    or (p_level_code is not null and p_level_code is distinct from v_old.level_code)
    or (p_delivery is not null and p_delivery <> v_old.delivery) then
    raise exception 'the exam type, level and delivery of a format are fixed' using errcode = '23514';
  end if;
  if (v_old.level_code is null) <> (v_level_name is null) or char_length(v_level_name) > 40 then
    raise exception 'a format with a level keeps a level name of 1 to 40 characters; one without has none' using errcode = '22023';
  end if;
  if (v_old.name, v_old.level_name, v_old.active) is not distinct from (v_name, v_level_name, v_active) then
    return p_id;
  end if;
  update public.exam_formats set name = v_name, level_name = v_level_name, active = v_active where id = p_id;
  perform public.fc_admin_write_audit('exam.format_updated', 'exam_format', p_id::text,
    jsonb_build_object('code', v_old.code, 'delivery', v_old.delivery, 'name', v_old.name, 'level_name', v_old.level_name, 'active', v_old.active),
    jsonb_build_object('code', v_old.code, 'delivery', v_old.delivery, 'name', v_name, 'level_name', v_level_name, 'active', v_active));
  return p_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) TO authenticated;

comment on function public.fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) is '
domain: exams
primary_entity: exam_format
purpose: Admin adds an exam format (code made from the type and level) or changes its name, level name and use; type, level and delivery are fixed (TPK-BPR-05)
reads: exam_types, exam_formats
writes: exam_formats, admin_audit_logs
access: authenticated
sync_impact: exam_formats rows of the global_exam_catalogue stream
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

CREATE OR REPLACE FUNCTION public.fc_exams_set_frame_status(p_id uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_frame public.exam_blueprints;
  v_section public.exam_blueprint_sections;
  v_replaced uuid[] := '{}';
begin
  perform public.fc_accounts_assert_permission('exams.catalogue.manage');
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

CREATE OR REPLACE FUNCTION public.fc_exams_delete_frame(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_frame public.exam_blueprints;
  v_before jsonb;
begin
  perform public.fc_accounts_assert_permission('exams.catalogue.manage');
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

