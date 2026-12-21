-- Soft delete of system exams (admin exam table: delete and bulk delete). `exams.deleted_at` marks a deleted exam; nothing is removed. The table lists
-- deleted exams only under the "deleted" state, an exam with a live version cannot be deleted, and a deleted exam cannot be published until restored.
-- Definitions: supabase/schemas/public/functions/exams/{fc_exams_soft_delete_exams,fc_exams_restore_exams,fc_exams_list_exams_page,fc_exams_publish_exam,fc_exams_list_exams}.sql,
-- admin/fc_admin_get_dashboard_stats.sql.
-- Rollback plan: restore the previous bodies of the four replaced routines (20261126090000, the list, publish and dashboard migrations), drop fc_exams_soft_delete_exams(uuid[]),
-- fc_exams_restore_exams(uuid[]), then `alter table public.exams drop column deleted_at`.

ALTER TABLE public.exams ADD COLUMN deleted_at timestamp with time zone;

-- The list gains a column, so its return type changes: the old one is dropped first.
DROP FUNCTION public.fc_exams_list_exams_page(text, text, text, integer, integer);

CREATE OR REPLACE FUNCTION public.fc_exams_list_exams_page(p_search text DEFAULT NULL::text, p_state text DEFAULT NULL::text, p_sort text DEFAULT 'updated_desc'::text, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS TABLE(id uuid, code text, title text, status text, format_name text, blueprint_id uuid, blueprint_version integer, group_count bigint, live_version integer, version_count bigint, updated_at timestamp with time zone, deleted_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'updated_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_content_editor();
  if v_sort not in ('updated_asc', 'updated_desc', 'title_asc', 'title_desc', 'groups_asc', 'groups_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('draft', 'live', 'deleted') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  return query
  with rows as (
    select e.id, e.code, e.title, e.status, f.name as format_name, b.id as blueprint_id, b.version as blueprint_version,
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
  select r.id, r.code, r.title, r.status, r.format_name, r.blueprint_id, r.blueprint_version, r.group_count, r.live_version, r.version_count, r.updated_at, r.deleted_at, count(*) over ()
  from rows r
  where (coalesce(p_search, '') = '' or r.title ilike v_like or r.code ilike v_like)
    -- A deleted exam (soft delete) is listed only under the "deleted" state; the other states never show it.
    and ((coalesce(p_state, '') = 'deleted') = (r.deleted_at is not null))
    and (p_state is null or p_state = 'deleted' or (p_state = 'live') = (r.live_version is not null))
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

REVOKE ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_exams_list_exams_page(p_search text, p_state text, p_sort text, p_limit integer, p_offset integer) is '
domain: exams
primary_entity: exams
purpose: List the system exams a page at a time (search by title or code, draft, live or deleted filter, whitelisted sort), each row with the total of the filtered set
reads: exam_items, exam_versions, exams, exam_blueprints, exam_formats
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_soft_delete_exams(p_ids uuid[]) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  if not (select public.fc_accounts_check_admin()) then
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
  if not (select public.fc_accounts_check_admin()) then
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
  if not (select public.fc_accounts_check_admin()) then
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

CREATE OR REPLACE FUNCTION public.fc_admin_get_dashboard_stats() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'utc')::date;
  v_result jsonb;
begin
  if not (select public.fc_accounts_check_admin()) then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'computed_at', v_now,
    'accounts_total', (select count(*) from auth.users),
    'accounts_new_7d', (select count(*) from auth.users where created_at >= v_now - interval '7 days'),
    'accounts_new_30d', (select count(*) from auth.users where created_at >= v_now - interval '30 days'),
    'accounts_deactivated', (select count(*) from public.deactivated_accounts),
    'learners_active_today', (
      select count(distinct s.owner_id) from public.study_sessions s
      where (s.started_at at time zone 'utc')::date = v_today and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'learners_active_7d', (
      select count(distinct s.owner_id) from public.study_sessions s
      where s.started_at >= v_now - interval '7 days' and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'learners_active_30d', (
      select count(distinct s.owner_id) from public.study_sessions s
      where s.started_at >= v_now - interval '30 days' and s.owner_id not in (select user_id from public.deactivated_accounts)
    ),
    'decks_total', (select count(*) from public.decks),
    'cards_total', (select count(*) from public.cards),
    'cards_new_30d', (select count(*) from public.cards where created_at >= v_now - interval '30 days'),
    'sessions_30d', (select count(*) from public.study_sessions where started_at >= v_now - interval '30 days'),
    'device_errors_24h', (select count(*) from public.client_logs where level = 'error' and received_at >= v_now - interval '24 hours'),
    'device_warnings_24h', (select count(*) from public.client_logs where level = 'warn' and received_at >= v_now - interval '24 hours'),
    -- The work waiting for an admin (the dashboard's queue): questions sent for review, exams not yet published. System
    -- content only, like the editor lists the numbers lead to (a teacher's or a centre's own drafts are theirs, not the queue).
    'questions_in_review', (
      select count(*) from public.questions q
      join public.question_groups g on g.id = q.group_id and g.owner_user_id is null and g.owner_org_id is null
      where q.status = 'review'
    ),
    'exams_draft', (select count(*) from public.exams where status = 'draft' and deleted_at is null and owner_user_id is null and owner_org_id is null),
    -- Support conversations waiting for an answer (support-chat.md section 7.4).
    'support_waiting', (select count(*) from public.support_conversations where status = 'open'),
    -- One entry per day for the last 30 days (UTC), oldest first, zero where nothing happened.
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'sessions', coalesce(s.sessions, 0),
        'active_learners', coalesce(s.learners, 0),
        'new_cards', coalesce(c.new_cards, 0)
      ) order by d.day), '[]'::jsonb)
      from generate_series(v_today - 29, v_today, interval '1 day') as d(day)
      left join (
        select (started_at at time zone 'utc')::date as day, count(*) as sessions, count(distinct owner_id) as learners
        from public.study_sessions
        where started_at >= (v_today - 29)::timestamptz
        group by 1
      ) s on s.day = d.day::date
      left join (
        select (created_at at time zone 'utc')::date as day, count(*) as new_cards
        from public.cards
        where created_at >= (v_today - 29)::timestamptz
        group by 1
      ) c on c.day = d.day::date
    )
  ) into v_result;

  return v_result;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_get_dashboard_stats() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_get_dashboard_stats() TO authenticated;

comment on function public.fc_admin_get_dashboard_stats() is '
domain: admin
primary_entity: dashboard_stats
purpose: Get dashboard stats
reads: auth.users, deactivated_accounts, study_sessions, decks, cards, client_logs, questions, question_groups, exams
writes: none
access: authenticated
sync_impact: none
';


CREATE OR REPLACE FUNCTION public.fc_exams_list_exams() RETURNS TABLE(id uuid, code text, title text, status text, format_id uuid, format_name text, blueprint_id uuid, blueprint_version integer, group_count bigint, live_version integer, version_count bigint, updated_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_content_editor();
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
