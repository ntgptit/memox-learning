CREATE OR REPLACE FUNCTION public.fc_accounts_reactivate_user(p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.deactivate');
  if not exists (select 1 from public.deactivated_accounts where user_id = p_user) then
    return;
  end if;
  delete from public.deactivated_accounts where user_id = p_user;
  update auth.users set banned_until = null where id = p_user;
  perform public.fc_admin_write_audit('user.reactivated', 'user', p_user::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_reactivate_user(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_reactivate_user(p_user uuid) TO authenticated;

comment on function public.fc_accounts_reactivate_user(p_user uuid) is '
domain: accounts
primary_entity: user
purpose: Reactivate user
reads: deactivated_accounts
writes: deactivated_accounts, auth.users
access: authenticated
sync_impact: none
';
