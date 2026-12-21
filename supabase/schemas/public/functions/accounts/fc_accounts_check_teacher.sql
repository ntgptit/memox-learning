CREATE OR REPLACE FUNCTION public.fc_accounts_check_teacher() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.user_roles where user_id = (select auth.uid()) and role_code = 'teacher'
  )
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_teacher() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_teacher() TO authenticated;

comment on function public.fc_accounts_check_teacher() is '
domain: accounts
primary_entity: teacher
purpose: Check teacher
reads: user_roles
writes: none
access: authenticated
sync_impact: none
';
