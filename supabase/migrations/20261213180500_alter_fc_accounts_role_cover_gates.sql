-- Granting, revoking and acting on an account need every admin permission of the role or the account (P5 5c, design section 13);
-- for the system roles nothing changes: admin holds every admin permission of editor, teacher holds only teach.personal, admin already needs admins.manage.
-- Custom roles are listed after the system roles by name.
-- Rollback plan: re-run the bodies of 20261213170100_alter_fc_accounts_split_permission_gates.sql (assert_manage_account) and of
-- 20261213140000_alter_fc_accounts_permission_gates.sql (grant_role, revoke_role, list_roles).

CREATE OR REPLACE FUNCTION public.fc_accounts_grant_role(p_user uuid, p_role text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('roles.assign')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_role = 'super_admin' then
    raise exception 'the super admin role is given in SQL, not here' using errcode = '23514';
  end if;
  if p_role = 'admin' and not (select public.fc_accounts_check_permission('admins.manage')) then
    raise exception 'only a super admin can grant the admin role' using errcode = '42501';
  end if;
  if not exists (select 1 from public.roles where code = p_role) then
    raise exception 'unknown role %', p_role using errcode = '22023';
  end if;
  if not (select public.fc_accounts_check_role_covered(p_role)) then
    raise exception 'the role holds a permission the actor lacks' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'unknown user' using errcode = '23503';
  end if;
  insert into public.user_roles (user_id, role_code, granted_by)
  values (p_user, p_role, (select auth.uid()))
  on conflict do nothing;
  if not found then
    return;
  end if;
  perform public.fc_admin_write_audit('role.granted', 'user', p_user::text, null, jsonb_build_object('role', p_role));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_grant_role(p_user uuid, p_role text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_grant_role(p_user uuid, p_role text) TO authenticated;

comment on function public.fc_accounts_grant_role(p_user uuid, p_role text) is '
domain: accounts
primary_entity: role
purpose: Grant role; roles.assign, admin needs admins.manage, and the actor holds every admin permission of the role (P5 5c)
reads: roles, role_permissions, auth.users
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_revoke_role(p_user uuid, p_role text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('roles.assign')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_role = 'super_admin' then
    raise exception 'the super admin role is not revoked here' using errcode = '23514';
  end if;
  if p_role = 'admin' then
    if not (select public.fc_accounts_check_permission('admins.manage')) then
      raise exception 'only a super admin can revoke the admin role' using errcode = '42501';
    end if;
    if p_user = (select auth.uid()) then
      raise exception 'an admin cannot revoke their own admin role' using errcode = '23514';
    end if;
    if exists (select 1 from public.user_roles where user_id = p_user and role_code = 'super_admin') then
      raise exception 'the admin role of a super admin cannot be revoked' using errcode = '23514';
    end if;
  end if;
  if not (select public.fc_accounts_check_role_covered(p_role)) then
    raise exception 'the role holds a permission the actor lacks' using errcode = '42501';
  end if;
  delete from public.user_roles where user_id = p_user and role_code = p_role;
  if not found then
    return;
  end if;
  perform public.fc_admin_write_audit('role.revoked', 'user', p_user::text, jsonb_build_object('role', p_role), null);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_revoke_role(p_user uuid, p_role text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_revoke_role(p_user uuid, p_role text) TO authenticated;

comment on function public.fc_accounts_revoke_role(p_user uuid, p_role text) is '
domain: accounts
primary_entity: role
purpose: Revoke role; roles.assign, admin needs admins.manage, and the actor holds every admin permission of the role (P5 5c)
reads: user_roles, role_permissions
writes: user_roles
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_assert_manage_account(p_target uuid, p_permission text) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission(p_permission);
  if not exists (select 1 from auth.users where id = p_target) then
    raise exception 'unknown user' using errcode = '23503';
  end if;
  if p_target = (select auth.uid()) then
    raise exception 'an admin cannot manage their own account here' using errcode = '23514';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_target and role_code = 'super_admin') then
    raise exception 'a super admin account cannot be changed here' using errcode = '23514';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_target and role_code = 'admin') and not (select public.fc_accounts_check_permission('admins.manage')) then
    raise exception 'only a super admin can change an admin account' using errcode = '42501';
  end if;
  if not (select public.fc_accounts_check_account_covered(p_target)) then
    raise exception 'the account holds a permission the actor lacks' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_manage_account(p_target uuid, p_permission text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_manage_account(p_target uuid, p_permission text) is '
domain: accounts
primary_entity: manage_account
purpose: Assert the signed-in account may act on another account: holds the permission of the action (users.edit, users.deactivate, users.delete or users.invite), the target exists, is not the actor nor a super admin, an admin target needs admins.manage, and the actor holds every admin permission of the target (P5 5c)
reads: auth.users, user_roles, role_permissions
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_list_roles() RETURNS TABLE(code text, name text, description text, is_system boolean, holder_count bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('users.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return query
  select r.code, r.name, r.description, r.is_system, (select count(*) from public.user_roles ur where ur.role_code = r.code)
  from public.roles r
  order by case r.code when 'super_admin' then 0 when 'admin' then 1 when 'editor' then 2 when 'teacher' then 3 else 4 end, r.name, r.code;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_roles() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_roles() TO authenticated;

comment on function public.fc_accounts_list_roles() is '
domain: accounts
primary_entity: roles
purpose: List roles: the system roles in a fixed order, then custom roles by name (P5 5c)
reads: user_roles, roles
writes: none
access: authenticated
sync_impact: none
';
