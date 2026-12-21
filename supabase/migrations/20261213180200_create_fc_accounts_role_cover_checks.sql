-- The "holds every admin permission" rules of P5 5c (design section 13): admin permission = every permission but teach.personal.
-- check_role_covered gates editing, deleting, granting and revoking a role; check_account_covered gates acting on an account.
-- Rollback: drop function public.fc_accounts_check_role_covered(text); drop function public.fc_accounts_check_account_covered(uuid) (after 20261213180500 is rolled back).

CREATE OR REPLACE FUNCTION public.fc_accounts_check_role_covered(p_role text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  return not exists (
    select 1
    from public.role_permissions rp
    where rp.role_code = p_role
      and rp.permission_code <> 'teach.personal'
      and not public.fc_accounts_check_permission(rp.permission_code)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_role_covered(p_role text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_check_role_covered(p_role text) is '
domain: accounts
primary_entity: role
purpose: Whether the signed-in account holds every admin permission (all but teach.personal) of a role, the rule for editing, deleting, granting and revoking it (P5 5c, design section 13)
reads: role_permissions
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_check_account_covered(p_user uuid) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  return not exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_code = ur.role_code
    where ur.user_id = p_user
      and rp.permission_code <> 'teach.personal'
      and not public.fc_accounts_check_permission(rp.permission_code)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_account_covered(p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_check_account_covered(p_user uuid) is '
domain: accounts
primary_entity: account
purpose: Whether the signed-in account holds every admin permission (all but teach.personal) that another account holds, the rule for acting on that account (P5 5c, design section 13)
reads: user_roles, role_permissions
writes: none
access: internal
sync_impact: none
';
