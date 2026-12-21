-- A deactivated account lists no permission, so the admin menu and buttons match the server gates (P5 design section 12, decided 2026-12-12).
-- Rollback plan: re-run the body of 20261213130200_create_fc_accounts_permission_checks.sql for this function.

CREATE OR REPLACE FUNCTION public.fc_accounts_list_my_permissions() RETURNS text[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(array_agg(distinct rp.permission_code order by rp.permission_code), '{}')
  from public.user_roles ur
  join public.role_permissions rp on rp.role_code = ur.role_code
  where ur.user_id = (select auth.uid())
    and not exists (select 1 from public.deactivated_accounts da where da.user_id = ur.user_id)
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_list_my_permissions() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_list_my_permissions() TO authenticated;

comment on function public.fc_accounts_list_my_permissions() is '
domain: accounts
primary_entity: permission
purpose: The permissions of the signed-in account, sorted, for the admin menu and buttons (P5 5b); none for a deactivated account
reads: user_roles, role_permissions, deactivated_accounts
writes: none
access: authenticated
sync_impact: none
';
