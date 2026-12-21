CREATE OR REPLACE FUNCTION public.fc_accounts_check_permission(p_permission text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  return public.fc_accounts_check_actor_permission((select auth.uid()), p_permission);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_permission(p_permission text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_permission(p_permission text) TO authenticated;

comment on function public.fc_accounts_check_permission(p_permission text) is '
domain: accounts
primary_entity: permission
purpose: Whether the signed-in account holds a permission through any of its roles; the gate of RPCs and RLS policies from P5 on
reads: permissions, user_roles, role_permissions, deactivated_accounts
writes: none
access: authenticated
sync_impact: none
';
