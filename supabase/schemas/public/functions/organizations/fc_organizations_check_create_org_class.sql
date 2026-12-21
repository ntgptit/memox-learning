CREATE OR REPLACE FUNCTION public.fc_organizations_check_create_org_class(p_org uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.org_members m join public.organizations o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = (select auth.uid()) and o.status = 'active' and m.status = 'active'
      and (m.role = 'owner' or m.class_create)
  )
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_check_create_org_class(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_check_create_org_class(p_org uuid) is '
domain: organizations
primary_entity: create_org_class
purpose: Check create org class
reads: org_members, organizations
writes: none
access: internal
sync_impact: none
';
