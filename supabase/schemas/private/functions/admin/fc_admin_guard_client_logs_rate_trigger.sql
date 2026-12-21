CREATE OR REPLACE FUNCTION private.fc_admin_guard_client_logs_rate_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if (
    select count(*) from public.client_logs
    where owner_id = new.owner_id and received_at > now() - interval '10 minutes'
  ) >= 1000 then
    raise exception 'client log rate limit reached' using errcode = '54000';
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_admin_guard_client_logs_rate_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_admin_guard_client_logs_rate_trigger() is '
domain: admin
primary_entity: client_logs_rate
purpose: Trigger: guard client logs rate
reads: client_logs
writes: none
access: trigger
sync_impact: none
';
