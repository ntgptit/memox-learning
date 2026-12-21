CREATE OR REPLACE FUNCTION public.fc_admin_get_client_log_device(context jsonb) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select coalesce(context ->> 'os', '') || '|' ||
    case when context ->> 'installedApp' = 'true' then 'app' else coalesce(context ->> 'browser', '') end
$$;

REVOKE ALL ON FUNCTION public.fc_admin_get_client_log_device(context jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_admin_get_client_log_device(context jsonb) is '
domain: admin
primary_entity: client_log_device
purpose: Get client log device
reads: none
writes: none
access: internal
sync_impact: none
';
