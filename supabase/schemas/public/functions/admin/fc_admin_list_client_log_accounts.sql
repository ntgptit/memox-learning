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
