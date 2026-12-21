CREATE OR REPLACE FUNCTION private.fc_accounts_guard_system_roles_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if old.is_system then
    raise exception 'system role % cannot be changed or deleted', old.code using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_accounts_guard_system_roles_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_accounts_guard_system_roles_trigger() is '
domain: accounts
primary_entity: system_roles
purpose: Trigger: guard system roles
reads: none
writes: none
access: trigger
sync_impact: none
';
