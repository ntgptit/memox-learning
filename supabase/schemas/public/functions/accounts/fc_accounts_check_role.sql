CREATE OR REPLACE FUNCTION public.fc_accounts_check_role(p_role text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.user_roles where user_id = (select auth.uid()) and role_code = p_role
  )
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_role(p_role text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_role(p_role text) TO authenticated;

comment on function public.fc_accounts_check_role(p_role text) is '
domain: accounts
primary_entity: role
purpose: Check role
reads: user_roles
writes: none
access: authenticated
sync_impact: none
';
