-- The device log lists as server-paged table sources (TASK-ADMIN-DATA-TABLE): a whitelisted sort and the total of the filtered set on every row.
-- Definitions: supabase/schemas/public/functions/admin/fc_admin_list_client_log_accounts.sql and fc_admin_list_client_logs.sql
-- The result type changes, so both functions are dropped and created again (one name, one signature).
-- Rollback plan: drop both and create the previous ones (the git history of the schema files above).
drop function if exists public.fc_admin_list_client_log_accounts(timestamp with time zone, text[], text, uuid, integer, integer);
drop function if exists public.fc_admin_list_client_logs(uuid, timestamp with time zone, text[], text, text, integer, integer);

CREATE OR REPLACE FUNCTION public.fc_admin_list_client_log_accounts(p_from timestamp with time zone, p_levels text[] DEFAULT NULL::text[], p_search text DEFAULT NULL::text, p_owner uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_sort text DEFAULT 'last_desc'::text) RETURNS TABLE(owner_id uuid, email text, entries bigint, devices text[], last_received_at timestamp with time zone, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_sort text := coalesce(p_sort, 'last_desc');
begin
  if not (select public.fc_accounts_check_admin()) then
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
  if not (select public.fc_accounts_check_admin()) then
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
