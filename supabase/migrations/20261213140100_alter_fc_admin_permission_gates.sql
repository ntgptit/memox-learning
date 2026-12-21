-- P5 5a-2: the gates of the admin routines ask for a permission instead of a role name (docs/plans/2026-12-12-admin-permissions-design.md,
-- inventory docs/plans/2026-12-12-admin-permissions-inventory.md). Each permission goes to exactly the system roles the old check let through,
-- so no account gains or loses anything: supabase/tests/sql/support/permission-matrix.expected (recorded before P5) must match cell for cell.
-- Routines: fc_admin_get_dashboard_stats, fc_admin_list_audit_logs, fc_admin_list_client_log_accounts, fc_admin_list_client_logs, fc_admin_list_settings, fc_admin_set_setting.
-- Rollback plan: re-run these routines from supabase/schemas at commit 3aba3e05e (before 5a-2); the permission tables and checks stay.
CREATE OR REPLACE FUNCTION public.fc_admin_get_dashboard_stats() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'utc')::date;
  v_result jsonb;
begin
  if not (select public.fc_accounts_check_permission('dashboard.view')) then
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

CREATE OR REPLACE FUNCTION public.fc_admin_list_audit_logs(p_actor uuid DEFAULT NULL::uuid, p_action text DEFAULT NULL::text, p_target_type text DEFAULT NULL::text, p_target_id text DEFAULT NULL::text, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone, p_search text DEFAULT NULL::text, p_sort text DEFAULT 'occurred_desc'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0) RETURNS TABLE(id bigint, occurred_at timestamp with time zone, actor_id uuid, actor_email text, action text, target_type text, target_id text, before jsonb, after jsonb, reason text, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'occurred_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not (select public.fc_accounts_check_permission('audit.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if v_sort not in ('occurred_desc', 'occurred_asc', 'actor_asc', 'actor_desc', 'action_asc', 'action_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  return query
  select l.id, l.occurred_at, l.actor_id, u.email::text, l.action, l.target_type, l.target_id, l.before, l.after, l.reason, count(*) over () as total
  from public.admin_audit_logs l
  left join auth.users u on u.id = l.actor_id
  where (p_actor is null or l.actor_id = p_actor)
    and (p_action is null or l.action = p_action)
    and (p_target_type is null or l.target_type = p_target_type)
    and (p_target_id is null or l.target_id = p_target_id)
    and (p_from is null or l.occurred_at >= p_from)
    and (p_to is null or l.occurred_at < p_to)
    and (coalesce(p_search, '') = '' or u.email ilike v_like or l.target_id ilike v_like)
  order by
    case when v_sort = 'occurred_asc' then l.occurred_at end asc,
    case when v_sort = 'occurred_asc' then l.id end asc,
    case when v_sort = 'actor_asc' then lower(u.email) end asc nulls last,
    case when v_sort = 'actor_desc' then lower(u.email) end desc nulls last,
    case when v_sort = 'action_asc' then l.action end asc,
    case when v_sort = 'action_desc' then l.action end desc,
    l.occurred_at desc,
    l.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_list_audit_logs(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_from timestamp with time zone, p_to timestamp with time zone, p_search text, p_sort text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_audit_logs(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_from timestamp with time zone, p_to timestamp with time zone, p_search text, p_sort text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_admin_list_audit_logs(p_actor uuid, p_action text, p_target_type text, p_target_id text, p_from timestamp with time zone, p_to timestamp with time zone, p_search text, p_sort text, p_limit integer, p_offset integer) is '
domain: admin
primary_entity: audit_logs
purpose: List audit logs a page at a time (filters, search by actor e-mail or target id, whitelisted sort), each row with the total of the filtered set
reads: admin_audit_logs, auth.users
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_admin_list_client_log_accounts(p_from timestamp with time zone, p_levels text[] DEFAULT NULL::text[], p_search text DEFAULT NULL::text, p_owner uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_sort text DEFAULT 'last_desc'::text) RETURNS TABLE(owner_id uuid, email text, entries bigint, devices text[], last_received_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'last_desc');
begin
  if not (select public.fc_accounts_check_permission('logs.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if v_sort not in ('last_desc', 'last_asc', 'email_asc', 'email_desc', 'entries_desc', 'entries_asc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  return query
  select
    l.owner_id,
    u.email::text,
    count(*),
    array_agg(distinct public.fc_admin_get_client_log_device(l.context) order by public.fc_admin_get_client_log_device(l.context)),
    max(l.received_at),
    count(*) over ()
  from public.client_logs l
  join auth.users u on u.id = l.owner_id
  where l.received_at >= p_from
    and (p_levels is null or l.level = any (p_levels))
    and (p_search is null or p_search = '' or u.email ilike public.fc_common_build_ilike_contains_pattern(p_search))
    and (p_owner is null or l.owner_id = p_owner)
  group by l.owner_id, u.email
  order by
    case when v_sort = 'last_asc' then max(l.received_at) end asc,
    case when v_sort = 'email_asc' then lower(u.email::text) end asc,
    case when v_sort = 'email_desc' then lower(u.email::text) end desc,
    case when v_sort = 'entries_asc' then count(*) end asc,
    case when v_sort = 'entries_desc' then count(*) end desc,
    max(l.received_at) desc, l.owner_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_list_client_log_accounts(p_from timestamp with time zone, p_levels text[], p_search text, p_owner uuid, p_limit integer, p_offset integer, p_sort text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_client_log_accounts(p_from timestamp with time zone, p_levels text[], p_search text, p_owner uuid, p_limit integer, p_offset integer, p_sort text) TO authenticated;

comment on function public.fc_admin_list_client_log_accounts(p_from timestamp with time zone, p_levels text[], p_search text, p_owner uuid, p_limit integer, p_offset integer, p_sort text) is '
domain: admin
primary_entity: client_log_accounts
purpose: List the accounts that sent client logs a page at a time (whitelisted sort), each row with the total of the filtered set
reads: client_logs, auth.users
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[] DEFAULT NULL::text[], p_device text DEFAULT NULL::text, p_app_version text DEFAULT NULL::text, p_limit integer DEFAULT 100, p_offset integer DEFAULT 0, p_sort text DEFAULT 'received_desc'::text) RETURNS TABLE(id uuid, received_at timestamp with time zone, occurred_at timestamp with time zone, level text, logger text, message text, details text, device_id uuid, owner_id uuid, session_id uuid, app_version text, context jsonb, device text, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'received_desc');
begin
  if not (select public.fc_accounts_check_permission('logs.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if v_sort not in ('received_desc', 'received_asc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  return query
  select l.id, l.received_at, l.occurred_at, l.level, l.logger, l.message, l.details, l.device_id, l.owner_id,
    l.session_id, l.app_version, l.context, public.fc_admin_get_client_log_device(l.context), count(*) over ()
  from public.client_logs l
  where l.owner_id = p_owner
    and l.received_at >= p_from
    and (p_levels is null or l.level = any (p_levels))
    and (p_device is null or public.fc_admin_get_client_log_device(l.context) = p_device)
    and (p_app_version is null or l.app_version = p_app_version)
  order by
    case when v_sort = 'received_asc' then l.received_at end asc,
    l.received_at desc, l.id
  limit least(greatest(coalesce(p_limit, 100), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[], p_device text, p_app_version text, p_limit integer, p_offset integer, p_sort text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[], p_device text, p_app_version text, p_limit integer, p_offset integer, p_sort text) TO authenticated;

comment on function public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[], p_device text, p_app_version text, p_limit integer, p_offset integer, p_sort text) is '
domain: admin
primary_entity: client_logs
purpose: List the client logs of one account a page at a time (whitelisted sort), each row with the total of the filtered set
reads: client_logs
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_admin_list_settings() RETURNS TABLE(key text, value_type text, value jsonb, default_value jsonb, description text, is_public boolean, updated_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('settings.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select s.key, s.value_type, s.value, s.default_value, s.description, s.is_public, s.updated_at
  from public.app_settings s
  order by s.key;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_list_settings() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_settings() TO authenticated;

comment on function public.fc_admin_list_settings() is '
domain: admin
primary_entity: settings
purpose: List settings
reads: app_settings
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_admin_set_setting(p_key text, p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_setting public.app_settings;
begin
  if not (select public.fc_accounts_check_permission('settings.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select * into v_setting from public.app_settings where key = p_key for update;
  if not found then
    raise exception 'unknown setting %', p_key using errcode = '22023';
  end if;
  if p_value is null or jsonb_typeof(p_value) is distinct from v_setting.value_type then
    raise exception 'setting % expects a %', p_key, v_setting.value_type using errcode = '22023';
  end if;
  if p_value = v_setting.value then
    return;
  end if;
  update public.app_settings set value = p_value, updated_at = now(), updated_by = (select auth.uid()) where key = p_key;
  perform public.fc_admin_write_audit('setting.changed', 'setting', p_key, jsonb_build_object('value', v_setting.value), jsonb_build_object('value', p_value));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_set_setting(p_key text, p_value jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_set_setting(p_key text, p_value jsonb) TO authenticated;

comment on function public.fc_admin_set_setting(p_key text, p_value jsonb) is '
domain: admin
primary_entity: setting
purpose: Set setting
reads: app_settings
writes: app_settings
access: authenticated
sync_impact: none
';
