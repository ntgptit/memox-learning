CREATE OR REPLACE FUNCTION public.fc_accounts_grant_super_admin(p_email text) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null then
    raise exception 'no account with this e-mail' using errcode = '23503';
  end if;
  insert into public.user_roles (user_id, role_code, granted_by) values (v_user, 'super_admin', v_user), (v_user, 'admin', v_user)
  on conflict do nothing;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_grant_super_admin(p_email text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_grant_super_admin(p_email text) TO service_role;

comment on function public.fc_accounts_grant_super_admin(p_email text) is '
domain: accounts
primary_entity: super_admin
purpose: Grant super admin
reads: auth.users
writes: none
access: service_role
sync_impact: none
';
