CREATE OR REPLACE FUNCTION public.fc_organizations_assert_org_active(p_org uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_organizations_check_org_active(p_org) then
    raise exception 'the organization is suspended' using errcode = '23514';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_assert_org_active(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_assert_org_active(p_org uuid) is '
domain: organizations
primary_entity: org_active
purpose: Refuse a write of a suspended organization (E24)
reads: organizations
writes: none
access: internal
sync_impact: none
';
