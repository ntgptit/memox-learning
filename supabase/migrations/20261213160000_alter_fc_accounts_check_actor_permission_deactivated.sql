-- A deactivated account holds no permission (P5 design section 12, decided 2026-12-12): every RPC, RLS policy and Edge Function gate goes through this check.
-- The roles stay; reactivating the account gives the permissions back.
-- Rollback plan: re-run the body of 20261213130200_create_fc_accounts_permission_checks.sql for this function.

CREATE OR REPLACE FUNCTION public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if p_permission is null or not exists (select 1 from public.permissions where code = p_permission) then
    raise exception 'unknown permission %', coalesce(p_permission, 'null') using errcode = '22023';
  end if;
  return p_actor is not null and exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_code = ur.role_code
    where ur.user_id = p_actor and rp.permission_code = p_permission
  ) and not exists (select 1 from public.deactivated_accounts da where da.user_id = p_actor);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) TO service_role;

comment on function public.fc_accounts_check_actor_permission(p_actor uuid, p_permission text) is '
domain: accounts
primary_entity: permission
purpose: Whether an explicit actor holds a permission through any of its roles, for Edge Functions and the permission checks (P5); a deactivated account holds none; an unknown permission code is an error
reads: permissions, user_roles, role_permissions, deactivated_accounts
writes: none
access: service_role
sync_impact: none
';

-- The comment of fc_accounts_check_permission names the table it now reads through this check.
comment on function public.fc_accounts_check_permission(p_permission text) is '
domain: accounts
primary_entity: permission
purpose: Whether the signed-in account holds a permission through any of its roles; the gate of RPCs and RLS policies from P5 on
reads: permissions, user_roles, role_permissions, deactivated_accounts
writes: none
access: authenticated
sync_impact: none
';
