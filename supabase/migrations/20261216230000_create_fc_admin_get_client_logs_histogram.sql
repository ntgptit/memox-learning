-- ADM logs (Wave 4A review fix): the 24 h histogram of the admin log page counted only the 50 rows of the page it was drawn from, and picking an
-- hour filtered that page in the browser, so the rows, the total and the pages disagreed. Two server reads fix both:
--   fc_admin_get_client_logs_histogram: errors and warnings of one account per UTC hour in [p_from, p_to), across every page (read only);
--   fc_admin_list_client_logs: a new last argument p_to (exclusive, default null = no end), so the page of one hour and its total come from the server.
-- Adding an argument changes the signature, so the list function is dropped and created again (one name, one signature); callers that send
-- named arguments without p_to keep working. Definitions: supabase/schemas/public/functions/admin/fc_admin_list_client_logs.sql and
-- fc_admin_get_client_logs_histogram.sql. No table, policy, publication or sync change.
-- Rollback plan: drop fc_admin_get_client_logs_histogram, drop the list function and create it again from migration
-- 20261213140100_alter_fc_admin_permission_gates.sql (its previous body and signature).
drop function if exists public.fc_admin_list_client_logs(uuid, timestamp with time zone, text[], text, text, integer, integer, text);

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
  where l.owner_id = p_owner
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
purpose: Count the errors and warnings of one account per UTC hour in [p_from, p_to), across every page of the log list, for the hourly histogram of the admin log page
reads: client_logs
writes: none
access: authenticated
sync_impact: none
';
