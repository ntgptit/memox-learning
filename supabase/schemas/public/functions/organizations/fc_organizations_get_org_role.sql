CREATE OR REPLACE FUNCTION public.fc_organizations_get_org_role(p_org uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select m.role from public.org_members m where m.org_id = p_org and m.user_id = (select auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_get_org_role(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_get_org_role(p_org uuid) is '
domain: organizations
primary_entity: org_role
purpose: Get org role
reads: org_members
writes: none
access: internal
sync_impact: none
';
