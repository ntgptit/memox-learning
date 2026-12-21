CREATE OR REPLACE FUNCTION public.fc_accounts_assert_admin_role() RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not coalesce((select public.fc_accounts_check_admin()), false) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_admin_role() FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_admin_role() is '
domain: accounts
primary_entity: admin_role
purpose: Assert admin role
reads: none
writes: none
access: internal
sync_impact: none
';
