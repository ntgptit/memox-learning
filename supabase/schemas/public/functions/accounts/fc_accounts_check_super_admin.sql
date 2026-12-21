CREATE OR REPLACE FUNCTION public.fc_accounts_check_super_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role_code = 'super_admin')
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_super_admin() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_super_admin() TO authenticated;

comment on function public.fc_accounts_check_super_admin() is '
domain: accounts
primary_entity: super_admin
purpose: Check super admin
reads: user_roles
writes: none
access: authenticated
sync_impact: none
';
