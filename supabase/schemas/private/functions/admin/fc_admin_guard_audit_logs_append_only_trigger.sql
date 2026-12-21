CREATE OR REPLACE FUNCTION private.fc_admin_guard_audit_logs_append_only_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  raise exception 'the admin audit log is append-only' using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_admin_guard_audit_logs_append_only_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_admin_guard_audit_logs_append_only_trigger() is '
domain: admin
primary_entity: audit_logs_append_only
purpose: Trigger: guard audit logs append only
reads: none
writes: none
access: trigger
sync_impact: none
';
