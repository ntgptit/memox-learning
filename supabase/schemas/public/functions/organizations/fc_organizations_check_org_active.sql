CREATE OR REPLACE FUNCTION public.fc_organizations_check_org_active(p_org uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select o.status = 'active' from public.organizations o where o.id = p_org), false)
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_check_org_active(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_check_org_active(p_org uuid) is '
domain: organizations
primary_entity: org_active
purpose: Check that an organization is active, not suspended (E24)
reads: organizations
writes: none
access: internal
sync_impact: none
';
