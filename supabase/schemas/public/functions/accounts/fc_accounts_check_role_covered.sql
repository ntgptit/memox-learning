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
