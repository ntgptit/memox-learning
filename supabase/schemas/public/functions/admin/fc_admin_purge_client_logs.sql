CREATE OR REPLACE FUNCTION public.fc_admin_purge_client_logs(keep interval DEFAULT '30 days'::interval) RETURNS bigint
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  removed bigint;
begin
  delete from public.client_logs where received_at < now() - keep;
  get diagnostics removed = row_count;
  return removed;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_admin_purge_client_logs(keep interval) FROM PUBLIC, anon, authenticated;

comment on function public.fc_admin_purge_client_logs(keep interval) is '
domain: admin
primary_entity: client_logs
purpose: Purge client logs
reads: client_logs
writes: client_logs
access: internal
sync_impact: none
';
