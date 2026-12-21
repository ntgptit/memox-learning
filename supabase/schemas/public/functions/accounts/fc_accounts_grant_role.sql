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
