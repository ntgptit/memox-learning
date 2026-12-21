CREATE OR REPLACE FUNCTION public.fc_organizations_list_org_members(p_org uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'display_name', p.display_name, 'role', m.role, 'status', m.status, 'joined_at', m.joined_at,
        'library_view', m.library_view, 'library_create', m.library_create, 'library_edit', m.library_edit,
        'library_delete', m.library_delete, 'class_create', m.class_create)
      order by (m.role = 'owner') desc, p.display_name nulls last, m.joined_at)
    from public.org_members m left join public.user_profiles p on p.user_id = m.user_id
    where m.org_id = p_org
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_list_org_members(p_org uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_list_org_members(p_org uuid) TO authenticated;

comment on function public.fc_organizations_list_org_members(p_org uuid) is '
domain: organizations
primary_entity: org_members
purpose: List org members
reads: org_members, user_profiles
writes: none
access: authenticated
sync_impact: none
';
