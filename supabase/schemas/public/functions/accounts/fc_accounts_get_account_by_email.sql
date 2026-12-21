CREATE OR REPLACE FUNCTION public.fc_accounts_get_account_by_email(p_email text) RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  perform public.fc_accounts_assert_permission('users.view');
  select id into v_user from auth.users where lower(email::text) = lower(btrim(coalesce(p_email, '')));
  if v_user is null then
    raise exception 'no account with this e-mail' using errcode = '22023';
  end if;
  return v_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_get_account_by_email(p_email text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_get_account_by_email(p_email text) is '
domain: accounts
primary_entity: account_by_email
purpose: Get account by email
reads: auth.users
writes: none
access: internal
sync_impact: none
';
