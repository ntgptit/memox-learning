CREATE OR REPLACE FUNCTION public.fc_accounts_grant_role_by_email(p_email text, p_role text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  if not (select public.fc_accounts_check_permission('roles.assign')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, '')));
  if v_user is null then
    raise exception 'unknown user' using errcode = '23503';
  end if;
  perform public.fc_accounts_grant_role(v_user, p_role);
  return v_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_grant_role_by_email(p_email text, p_role text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_grant_role_by_email(p_email text, p_role text) TO authenticated;

comment on function public.fc_accounts_grant_role_by_email(p_email text, p_role text) is '
domain: accounts
primary_entity: role_by_email
purpose: Grant role by email
reads: auth.users
writes: none
access: authenticated
sync_impact: none
';
