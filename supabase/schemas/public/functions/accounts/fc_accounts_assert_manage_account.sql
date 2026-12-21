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
