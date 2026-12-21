CREATE OR REPLACE FUNCTION private.fc_accounts_guard_super_admin_implies_admin_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'INSERT' then
    insert into public.user_roles (user_id, role_code, granted_by) values (new.user_id, 'admin', new.granted_by)
    on conflict do nothing;
    return new;
  end if;
  -- DELETE of an admin row: refused unless the account is going away (a cascade from auth.users) or is no longer a super admin.
  if exists (select 1 from auth.users where id = old.user_id)
     and exists (select 1 from public.user_roles where user_id = old.user_id and role_code = 'super_admin') then
    raise exception 'a super admin keeps the admin role' using errcode = '23514';
  end if;
  return old;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_accounts_guard_super_admin_implies_admin_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_accounts_guard_super_admin_implies_admin_trigger() is '
domain: accounts
primary_entity: super_admin_implies_admin
purpose: Trigger: guard super admin implies admin
reads: auth.users, user_roles
writes: none
access: trigger
sync_impact: none
';
