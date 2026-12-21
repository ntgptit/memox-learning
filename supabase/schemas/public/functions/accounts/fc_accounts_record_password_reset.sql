CREATE OR REPLACE FUNCTION public.fc_accounts_record_password_reset(p_user uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_email text;
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.invite');
  select u.email::text into v_email from auth.users u where u.id = p_user;
  if exists (select 1 from public.deactivated_accounts where user_id = p_user) then
    raise exception 'a deactivated account cannot receive a reset e-mail' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('user.password_reset_requested', 'user', p_user::text);
  return v_email;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_record_password_reset(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_record_password_reset(p_user uuid) TO authenticated;

comment on function public.fc_accounts_record_password_reset(p_user uuid) is '
domain: accounts
primary_entity: password_reset
purpose: Record password reset
reads: auth.users, deactivated_accounts
writes: none
access: authenticated
sync_impact: none
';
