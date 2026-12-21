CREATE OR REPLACE FUNCTION public.fc_accounts_deactivate_user(p_user uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.deactivate');
  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'a reason of 1 to 500 characters is required' using errcode = '22023';
  end if;
  if exists (select 1 from public.deactivated_accounts where user_id = p_user) then
    return;
  end if;
  insert into public.deactivated_accounts (user_id, deactivated_by, reason) values (p_user, (select auth.uid()), btrim(p_reason));
  update auth.users set banned_until = 'infinity' where id = p_user;
  delete from auth.sessions where user_id = p_user;
  perform public.fc_admin_write_audit('user.deactivated', 'user', p_user::text, null, null, btrim(p_reason));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_deactivate_user(p_user uuid, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_deactivate_user(p_user uuid, p_reason text) TO authenticated;

comment on function public.fc_accounts_deactivate_user(p_user uuid, p_reason text) is '
domain: accounts
primary_entity: user
purpose: Deactivate user
reads: deactivated_accounts
writes: auth.users
access: authenticated
sync_impact: none
';
