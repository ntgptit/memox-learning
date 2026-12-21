-- P5 5a-2: the gates of the exams routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_exams_assert_exam_writable, fc_exams_create_exam, fc_exams_delete_exam, fc_exams_get_exam_report, fc_exams_get_exam_version, fc_exams_list_exam_catalogue, fc_exams_list_exams, fc_exams_list_exams_page, fc_exams_list_group_templates_manage, fc_exams_publish_exam, fc_exams_reopen_exam, fc_exams_restore_exams, fc_exams_save_exam_format, fc_exams_save_exam_type, fc_exams_save_group_template_as_new, fc_exams_set_exam_vocabulary, fc_exams_soft_delete_exams, fc_exams_unpublish_exam, fc_exams_update_group_template_text.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_exams_assert_exam_writable(p_exam uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_exam from public.exams where id = p_exam;
  if not found then
    -- As before for editors (an unknown exam); anyone else cannot tell an unknown exam from someone else's.
    if public.fc_accounts_check_permission('exams.edit') then
      raise exception 'unknown exam' using errcode = '22023';
    end if;
    raise exception 'not your exam' using errcode = '42501';
  end if;
  if v_exam.owner_user_id is null and v_exam.owner_org_id is null then
    perform public.fc_accounts_assert_permission('exams.edit');
    return;
  end if;
  if v_exam.owner_user_id is distinct from (select auth.uid()) then
    raise exception 'not your exam' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_assert_exam_writable(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_assert_exam_writable(p_exam uuid) is '
domain: exams
primary_entity: exam_writable
purpose: Assert exam writable
reads: exams
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text DEFAULT 'test'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_skill text;
begin
  perform public.fc_accounts_assert_signed_in();
  if coalesce(p_personal, false) then
    if not public.fc_accounts_check_permission('teach.personal') then
      raise exception 'teacher role required' using errcode = '42501';
    end if;
  else
    perform public.fc_accounts_assert_permission('exams.edit');
  end if;
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id) then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id and status = 'active') then
    raise exception 'an exam follows an active frame' using errcode = '23514';
  end if;
  -- An exam type or format out of use only stops new exams (TPK-BPR-05); exams made before keep working.
  if exists (
    select 1 from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id left join public.exam_types t on t.id = f.type_id
    where b.id = p_blueprint_id and (not f.active or (t.id is not null and not t.active))
  ) then
    raise exception 'the exam type or format of this frame is not in use' using errcode = '23514';
  end if;
  select skill into v_skill from public.exam_blueprint_sections where blueprint_id = p_blueprint_id order by position limit 1;
  perform public.fc_exams_assert_audio_mode(v_skill, p_audio_mode);
  if coalesce(p_kind, '') not in ('test', 'practice') then
    raise exception 'an exam is a test or a practice exam' using errcode = '23514';
  end if;
  insert into public.exams (code, title, blueprint_id, audio_mode, owner_user_id, created_by, kind)
  values (coalesce(nullif(lower(btrim(p_code)), ''), public.fc_exams_generate_exam_code(p_blueprint_id)), btrim(p_title), p_blueprint_id, p_audio_mode,
          case when coalesce(p_personal, false) then (select auth.uid()) end, (select auth.uid()), p_kind)
  returning id into v_id;
  perform public.fc_exams_write_exam_audit(v_id, 'exam.created', 'exam', v_id);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) TO authenticated;

comment on function public.fc_exams_create_exam(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean, p_kind text) is '
domain: exams
primary_entity: exam
purpose: Create exam of one kind, test or practice (the code is generated when none is given)
reads: exam_blueprints, exam_formats, exam_types, exam_blueprint_sections, exams
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_delete_exam(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- A system exam is deleted by an admin; a personal one by its owner (E30: even without the teacher role any more).
  if exists (select 1 from public.exams where id = p_id and (owner_user_id is not null or owner_org_id is not null)) then
    perform public.fc_exams_assert_exam_writable(p_id);
  else
    if not (select public.fc_accounts_check_permission('exams.publish')) then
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

CREATE OR REPLACE FUNCTION public.fc_exams_get_exam_report(p_exam uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('exams.publish')) then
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

CREATE OR REPLACE FUNCTION public.fc_exams_get_exam_version(p_version uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_version public.exam_versions;
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  perform public.fc_exams_assert_system_exam((select exam_id from public.exam_versions where id = p_version));
  select * into v_version from public.exam_versions where id = p_version;
  if not found then
    return null;
  end if;
  return public.fc_exams_get_exam_with_answers(v_version.snapshot, (select keys from public.exam_version_keys where version_id = p_version))
    || jsonb_build_object('version', jsonb_build_object('id', v_version.id, 'exam_id', v_version.exam_id, 'version', v_version.version,
      'published_at', v_version.published_at, 'unpublished_at', v_version.unpublished_at));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_exam_version(p_version uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_exam_version(p_version uuid) TO authenticated;

comment on function public.fc_exams_get_exam_version(p_version uuid) is '
domain: exams
primary_entity: exam_version
purpose: Get exam version
reads: exam_versions, exam_version_keys
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_exam_catalogue() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  return jsonb_build_object(
    'types', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', t.id, 'code', t.code, 'name', t.name, 'sort_order', t.sort_order, 'active', t.active,
          'format_count', (select count(*) from public.exam_formats f where f.type_id = t.id))
        order by t.sort_order, t.code)
      from public.exam_types t
    ), '[]'::jsonb),
    'formats', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', f.id, 'type_id', f.type_id, 'code', f.code, 'level_code', f.level_code, 'level_name', f.level_name,
          'delivery', f.delivery, 'name', f.name, 'active', f.active,
          'frame_count', (select count(*) from public.exam_blueprints b where b.format_id = f.id),
          'exam_count', (select count(*) from public.exams e join public.exam_blueprints b on b.id = e.blueprint_id where b.format_id = f.id))
        order by f.code, f.delivery)
      from public.exam_formats f
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_exam_catalogue() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exam_catalogue() TO authenticated;

comment on function public.fc_exams_list_exam_catalogue() is '
domain: exams
primary_entity: exam_catalogue
purpose: List the exam types and formats with how many formats, frames and exams use each (admin, editor)
reads: exam_types, exam_formats, exam_blueprints, exams
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_exams() RETURNS TABLE(id uuid, code text, title text, status text, format_id uuid, format_name text, blueprint_id uuid, blueprint_version integer, group_count bigint, live_version integer, version_count bigint, updated_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  return query
  select e.id, e.code, e.title, e.status, f.id, f.name, b.id, b.version,
    (select count(*) from public.exam_items i where i.exam_id = e.id),
    (select v.version from public.exam_versions v where v.exam_id = e.id and v.unpublished_at is null),
    (select count(*) from public.exam_versions v where v.exam_id = e.id and not v.trial),
    e.updated_at
  from public.exams e
  join public.exam_blueprints b on b.id = e.blueprint_id
  join public.exam_formats f on f.id = b.format_id
  -- System exams only: a teacher's own exams are listed by my_list_exams, to them alone.
  where e.owner_user_id is null and e.owner_org_id is null and e.deleted_at is null
  order by e.updated_at desc, e.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_exams() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exams() TO authenticated;

comment on function public.fc_exams_list_exams() is '
domain: exams
primary_entity: exams
purpose: List exams
reads: exam_items, exam_versions, exams, exam_blueprints, exam_formats
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_exams_page(p_search text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'updated_desc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0, p_kind text DEFAULT NULL::text) RETURNS TABLE(id uuid, code text, title text, status text, kind text, format_name text, blueprint_id uuid, blueprint_version integer, group_count bigint, live_version integer, version_count bigint, updated_at timestamp with time zone, deleted_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'updated_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  if v_sort not in ('updated_asc', 'updated_desc', 'title_asc', 'title_desc', 'groups_asc', 'groups_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('draft', 'live', 'deleted') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  if p_kind is not null and p_kind not in ('test', 'practice') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  return query
  with rows as (
    select e.id, e.code, e.title, e.status, e.kind, f.name as format_name, b.id as blueprint_id, b.version as blueprint_version,
      (select count(*) from public.exam_items i where i.exam_id = e.id) as group_count,
      (select v.version from public.exam_versions v where v.exam_id = e.id and v.unpublished_at is null) as live_version,
      (select count(*) from public.exam_versions v where v.exam_id = e.id and not v.trial) as version_count,
      e.updated_at, e.deleted_at
    from public.exams e
    join public.exam_blueprints b on b.id = e.blueprint_id
    join public.exam_formats f on f.id = b.format_id
    -- System exams only: a teacher's own exams are listed by my_list_exams, to them alone.
    where e.owner_user_id is null and e.owner_org_id is null
  )
  select r.id, r.code, r.title, r.status, r.kind, r.format_name, r.blueprint_id, r.blueprint_version, r.group_count, r.live_version, r.version_count, r.updated_at, r.deleted_at, count(*) over ()
  from rows r
  where (coalesce(p_search, '') = '' or r.title ilike v_like or r.code ilike v_like)
    -- A deleted exam (soft delete) is listed only under the "deleted" state; the other states never show it.
    and ((coalesce(p_state, '') = 'deleted') = (r.deleted_at is not null))
    and (p_state is null or p_state = 'deleted' or (p_state = 'live') = (r.live_version is not null))
    and (p_kind is null or r.kind = p_kind)
  order by
    case when v_sort = 'updated_asc' then r.updated_at end asc,
    case when v_sort = 'title_asc' then lower(r.title) end asc,
    case when v_sort = 'title_desc' then lower(r.title) end desc,
    case when v_sort = 'groups_asc' then r.group_count end asc,
    case when v_sort = 'groups_desc' then r.group_count end desc,
    r.updated_at desc, r.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) TO authenticated;

comment on function public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer, p_kind text) is '
domain: exams
primary_entity: exams
purpose: List the system exams a page at a time (search by title or code, draft, live or deleted filter, test or practice filter, whitelisted sort), each row with the total of the filtered set
reads: exam_items, exam_versions, exams, exam_blueprints, exam_formats
writes: none
access: authenticated
sync_impact: none
';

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
        'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode, 'section_id', s.id, 'skill', s.skill,
        'consistent', public.fc_exams_check_template_ranges(s.id),
        'used_by', (select count(*) from public.question_groups q where q.template_group_id = g.id))
      order by s.position, g.position)
    from public.exam_blueprint_sections s
    join public.exam_blueprint_groups g on g.section_id = s.id and g.active
    where s.blueprint_id = p_blueprint_id
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) TO authenticated;

comment on function public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) is '
domain: exams
primary_entity: group_template
purpose: List the active template groups of a frame with how many exam groups use each and whether the ranges are consistent (admin)
reads: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, question_groups
writes: none
access: admin
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_publish_exam(p_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_check jsonb;
  v_built jsonb;
  v_scale uuid;
  v_version uuid;
  v_number integer;
begin
  if not (select public.fc_accounts_check_permission('exams.publish')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_exam from public.exams where id = p_id for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  -- A personal exam is not published before 11.4 (the gate on reading exam versions, EDU_PLATFORM §5.7).
  if v_exam.owner_user_id is not null or v_exam.owner_org_id is not null then
    raise exception 'a personal exam cannot be published yet' using errcode = '42501';
  end if;
  if v_exam.deleted_at is not null then
    raise exception 'the exam is deleted; restore it first' using errcode = '23514';
  end if;
  if v_exam.status <> 'draft' then
    raise exception 'the exam is already published; reopen it to publish a new version' using errcode = '23514';
  end if;
  v_check := public.fc_exams_check_exam(p_id);
  if not (v_check ->> 'ready')::boolean then
    raise exception 'the exam cannot be published: %', v_check -> 'issues' -> 0 ->> 'code'
      using errcode = '23514', detail = (v_check -> 'issues')::text;
  end if;
  select id into v_scale from public.exam_scoring_scales where blueprint_id = v_exam.blueprint_id and version = 1;
  v_built := public.fc_exams_build_snapshot(p_id);
  v_number := coalesce((select max(version) from public.exam_versions where exam_id = p_id and not trial), 0) + 1;

  update public.exam_versions set unpublished_at = now() where exam_id = p_id and unpublished_at is null and not trial;
  insert into public.exam_versions (
    exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, published_by
  ) values (
    p_id, v_number, v_exam.blueprint_id, v_scale, v_built -> 'snapshot',
    array(select jsonb_array_elements_text(v_built -> 'question_ids')::uuid),
    array(select jsonb_array_elements_text(v_built -> 'media_ids')::uuid),
    jsonb_array_length(v_built -> 'question_ids'),
    (select sum((s ->> 'max_score')::integer) from jsonb_array_elements(v_check -> 'sections') s),
    (v_check ->> 'total_seconds')::integer,
    (select auth.uid())
  )
  returning id into v_version;
  insert into public.exam_version_keys (version_id, keys) values (v_version, v_built -> 'keys');
  update public.exams set status = 'published', updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.published', 'exam', p_id::text, null, jsonb_build_object('version', v_number, 'version_id', v_version));
  return v_version;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_publish_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_publish_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_publish_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Publish exam
reads: exams, exam_scoring_scales, exam_versions
writes: exam_versions, exams
access: authenticated
sync_impact: exam_versions, exams
';

CREATE OR REPLACE FUNCTION public.fc_exams_reopen_exam(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text;
begin
  perform public.fc_exams_assert_system_exam(p_id);
  perform public.fc_accounts_assert_permission('exams.edit');
  select status into v_status from public.exams where id = p_id for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  if v_status = 'draft' then
    return;
  end if;
  update public.exams set status = 'draft', updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.reopened', 'exam', p_id::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_reopen_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_reopen_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_reopen_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Reopen exam
reads: exams
writes: exams
access: authenticated
sync_impact: exams
';

CREATE OR REPLACE FUNCTION public.fc_exams_restore_exams(p_ids uuid[]) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  if not (select public.fc_accounts_check_permission('exams.publish')) then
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
  perform public.fc_accounts_assert_permission('exams.templates.manage');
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
  perform public.fc_accounts_assert_permission('exams.templates.manage');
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
    question_content, option_kind, option_columns, prompt_mode)
  values (
    v_old.section_id, v_old.position, v_label,
    coalesce((p_group ->> 'first_question')::integer, v_old.first_question), coalesce((p_group ->> 'question_count')::integer, v_old.question_count),
    coalesce(p_group ->> 'instruction', v_old.instruction), coalesce((p_group ->> 'has_example')::boolean, v_old.has_example),
    coalesce((p_group ->> 'has_passage')::boolean, v_old.has_passage), coalesce((p_group ->> 'has_passage_image')::boolean, v_old.has_passage_image),
    coalesce((p_group ->> 'has_transcript')::boolean, v_old.has_transcript), coalesce(p_group ->> 'question_content', v_old.question_content),
    coalesce(p_group ->> 'option_kind', v_old.option_kind), coalesce((p_group ->> 'option_columns')::smallint, v_old.option_columns),
    coalesce(p_group ->> 'prompt_mode', v_old.prompt_mode))
  returning id into v_id;
  -- The groups of a section have to keep covering its questions in order, or no new exam on this frame could make its groups: a change that breaks it is refused whole.
  if not public.fc_exams_check_template_ranges(v_old.section_id) then
    raise exception 'the template groups of this section would no longer cover its questions in order' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('exam.group_template_saved_as_new', 'exam_blueprint_group', v_id::text);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) TO authenticated;

comment on function public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) is '
domain: exams
primary_entity: group_template
purpose: Save a changed structure (flags, count, range) of a template group as a NEW template with another name; the old one stops being offered to new exams (admin)
reads: exam_blueprint_groups
writes: exam_blueprint_groups
access: admin
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission('exams.edit');
  if p_deck_id is not null and not exists (select 1 from public.curated_decks where id = p_deck_id) then
    raise exception 'unknown curated deck' using errcode = '23503';
  end if;
  update public.exams set vocabulary_deck_id = p_deck_id, updated_at = now() where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('exam.vocabulary_set', 'exam', p_id::text, null, jsonb_build_object('deck', p_deck_id));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) TO authenticated;

comment on function public.fc_exams_set_exam_vocabulary(p_id uuid, p_deck_id uuid) is '
domain: exams
primary_entity: exam_vocabulary
purpose: Set exam vocabulary
reads: curated_decks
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
  if not (select public.fc_accounts_check_permission('exams.publish')) then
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

CREATE OR REPLACE FUNCTION public.fc_exams_unpublish_exam(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_version public.exam_versions;
begin
  perform public.fc_exams_assert_system_exam(p_id);
  if not (select public.fc_accounts_check_permission('exams.publish')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  perform 1 from public.exams where id = p_id for update;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  select * into v_version from public.exam_versions where exam_id = p_id and unpublished_at is null;
  if not found then
    raise exception 'the exam has no live version' using errcode = '23514';
  end if;
  update public.exam_versions set unpublished_at = now() where id = v_version.id;
  update public.exams set status = 'draft', updated_at = now() where id = p_id;
  perform public.fc_admin_write_audit('exam.unpublished', 'exam', p_id::text, null, jsonb_build_object('version', v_version.version));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_unpublish_exam(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_unpublish_exam(p_id uuid) TO authenticated;

comment on function public.fc_exams_unpublish_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Unpublish exam
reads: exams, exam_versions
writes: exam_versions, exams
access: authenticated
sync_impact: exam_versions, exams
';

CREATE OR REPLACE FUNCTION public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_template public.exam_blueprint_groups;
  v_label text := btrim(coalesce(p_label, ''));
  v_instruction text := coalesce(p_instruction, '');
  v_changed integer := 0;
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
  select * into v_template from public.exam_blueprint_groups where id = p_id and active for update;
  if not found then
    raise exception 'unknown or inactive template group' using errcode = '23503';
  end if;
  if char_length(v_label) not between 1 and 40 or char_length(v_instruction) > 500 then
    raise exception 'label or lead-in out of range' using errcode = '23514';
  end if;
  update public.exam_blueprint_groups set label = v_label, instruction = v_instruction where id = p_id;
  -- The lead-in follows only the groups not written yet, in exams still being authored; a group that has questions written keeps the one it was made with.
  update public.question_groups g set instruction = v_instruction, updated_at = now()
  where g.template_group_id = p_id and g.instruction is distinct from v_instruction
    and exists (select 1 from public.exam_items i join public.exams e on e.id = i.exam_id where i.group_id = g.id and e.status = 'draft')
    and not exists (
      select 1 from public.questions q
      where q.group_id = g.id and q.status <> 'retired'
        and (btrim(q.prompt) <> '' or q.media_id is not null
          or exists (select 1 from public.question_answer_keys k where k.question_id = q.id)
          or exists (select 1 from public.question_options o where o.question_id = q.id and (btrim(o.body) <> '' or o.media_id is not null))));
  get diagnostics v_changed = row_count;
  perform public.fc_admin_write_audit('exam.group_template_text_updated', 'exam_blueprint_group', p_id::text);
  return v_changed;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) TO authenticated;

comment on function public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) is '
domain: exams
primary_entity: group_template
purpose: Change the label and the lead-in of a template group in place (admin); returns how many unwritten exam groups took the new lead-in
reads: exam_blueprint_groups, question_groups, exam_items, exams, questions
writes: exam_blueprint_groups, question_groups
access: admin
sync_impact: none
';
