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
