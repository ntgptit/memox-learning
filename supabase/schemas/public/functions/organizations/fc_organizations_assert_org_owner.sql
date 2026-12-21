CREATE OR REPLACE FUNCTION public.fc_organizations_assert_org_owner(p_org uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if public.fc_organizations_get_org_role(p_org) is distinct from 'owner' then
    raise exception 'owner of the organization required' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_assert_org_owner(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_assert_org_owner(p_org uuid) is '
domain: organizations
primary_entity: org_owner
purpose: Assert org owner
reads: none
writes: none
access: internal
sync_impact: none
';
