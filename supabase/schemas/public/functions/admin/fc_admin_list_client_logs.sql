CREATE OR REPLACE FUNCTION public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[] DEFAULT NULL::text[], p_device text DEFAULT NULL::text, p_app_version text DEFAULT NULL::text, p_limit integer DEFAULT 100, p_offset integer DEFAULT 0, p_sort text DEFAULT 'received_desc'::text, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS TABLE(id uuid, received_at timestamp with time zone, occurred_at timestamp with time zone, level text, logger text, message text, details text, device_id uuid, owner_id uuid, session_id uuid, app_version text, context jsonb, device text, total bigint)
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
    and (p_to is null or l.received_at < p_to)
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

REVOKE ALL ON FUNCTION public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[], p_device text, p_app_version text, p_limit integer, p_offset integer, p_sort text, p_to timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[], p_device text, p_app_version text, p_limit integer, p_offset integer, p_sort text, p_to timestamp with time zone) TO authenticated;

comment on function public.fc_admin_list_client_logs(p_owner uuid, p_from timestamp with time zone, p_levels text[], p_device text, p_app_version text, p_limit integer, p_offset integer, p_sort text, p_to timestamp with time zone) is '
domain: admin
primary_entity: client_logs
purpose: List the client logs of one account a page at a time (whitelisted sort), each row with the total of the filtered set; p_to (exclusive) narrows the window to one hour of the histogram
reads: client_logs
writes: none
access: authenticated
sync_impact: none
';
