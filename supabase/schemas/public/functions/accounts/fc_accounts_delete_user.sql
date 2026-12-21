CREATE OR REPLACE FUNCTION public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_email text;
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.delete');
  select email::text into v_email from auth.users where id = p_user;
  if p_email is null or lower(btrim(p_email)) is distinct from lower(v_email) then
    raise exception 'the e-mail typed does not match the account' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'a reason of 1 to 500 characters is required' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit(
    'user.deleted', 'user', p_user::text,
    jsonb_build_object('email', left(v_email, 1) || '***' || substr(v_email, position('@' in v_email))),
    null,
    btrim(p_reason)
  );
  perform public.fc_media_purge_avatar_media(p_user);
  delete from auth.users where id = p_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) TO authenticated;

comment on function public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) is '
domain: accounts
primary_entity: user
purpose: Delete user
reads: auth.users
writes: auth.users
access: authenticated
sync_impact: none
';
