CREATE OR REPLACE FUNCTION public.fc_organizations_list_my_organizations() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'status', o.status, 'role', m.role, 'member_status', m.status,
      'class_create', m.class_create, 'library_view', m.library_view, 'library_create', m.library_create)
    order by o.name, o.id), '[]'::jsonb)
  from public.org_members m join public.organizations o on o.id = m.org_id
  where m.user_id = (select auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_list_my_organizations() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_list_my_organizations() TO authenticated;

comment on function public.fc_organizations_list_my_organizations() is '
domain: organizations
primary_entity: my_organizations
purpose: List my organizations
reads: org_members, organizations
writes: none
access: authenticated
sync_impact: none
';
