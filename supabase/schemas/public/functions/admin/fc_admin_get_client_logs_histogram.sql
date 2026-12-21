CREATE OR REPLACE FUNCTION public.fc_admin_get_client_logs_histogram(p_owner uuid, p_from timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone, p_device text DEFAULT NULL::text, p_app_version text DEFAULT NULL::text) RETURNS TABLE(hour_start timestamp with time zone, errors bigint, warnings bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('logs.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select
    date_bin(interval '1 hour', l.received_at, timestamp with time zone '1970-01-01 00:00:00+00') as hour_start,
    count(*) filter (where l.level = 'error'),
    count(*) filter (where l.level = 'warn')
  from public.client_logs l
  where (p_owner is null or l.owner_id = p_owner)
    and l.received_at >= p_from
    and (p_to is null or l.received_at < p_to)
    and l.level in ('error', 'warn')
    and (p_device is null or public.fc_admin_get_client_log_device(l.context) = p_device)
    and (p_app_version is null or l.app_version = p_app_version)
  group by 1
  order by 1;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_get_client_logs_histogram(p_owner uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_device text, p_app_version text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_admin_get_client_logs_histogram(p_owner uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_device text, p_app_version text) TO authenticated;

comment on function public.fc_admin_get_client_logs_histogram(p_owner uuid, p_from timestamp with time zone, p_to timestamp with time zone, p_device text, p_app_version text) is '
domain: admin
primary_entity: client_logs
purpose: Count the errors and warnings of one account (or all accounts when p_owner is null) per UTC hour in [p_from, p_to), across every page of the log list, for the hourly histogram of the admin log page
reads: client_logs
writes: none
access: authenticated
sync_impact: none
';
