CREATE OR REPLACE FUNCTION public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  perform public.fc_organizations_assert_org_active(p_org);
  update public.org_members
  set library_view = p_library_view or p_library_create or p_library_edit or p_library_delete,
      library_create = p_library_create, library_edit = p_library_edit, library_delete = p_library_delete, class_create = p_class_create
  where org_id = p_org and user_id = p_user and role = 'teacher';
  if not found then
    raise exception 'unknown teacher of the organization' using errcode = '22023';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) TO authenticated;

comment on function public.fc_organizations_set_org_member_rights(p_org uuid, p_user uuid, p_library_view boolean, p_library_create boolean, p_library_edit boolean, p_library_delete boolean, p_class_create boolean) is '
domain: organizations
primary_entity: org_member_rights
purpose: Set org member rights
reads: none
writes: org_members
access: authenticated
sync_impact: none
';
