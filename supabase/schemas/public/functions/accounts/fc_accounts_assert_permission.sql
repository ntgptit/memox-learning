CREATE OR REPLACE FUNCTION public.fc_accounts_assert_permission(p_permission text) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_accounts_check_permission(p_permission) then
    raise exception 'permission % required', p_permission using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_permission(p_permission text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_permission(p_permission text) is '
domain: accounts
primary_entity: permission
purpose: Raise 42501 unless the signed-in account holds the permission; called first by gated RPCs (P5)
reads: permissions, user_roles, role_permissions
writes: none
access: internal
sync_impact: none
';
