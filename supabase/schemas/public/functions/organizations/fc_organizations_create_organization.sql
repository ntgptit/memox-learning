CREATE OR REPLACE FUNCTION public.fc_organizations_create_organization(p_name text, p_owner uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  if not exists (select 1 from auth.users where id = p_owner) then
    raise exception 'unknown owner' using errcode = '22023';
  end if;
  insert into public.organizations (name, created_by) values (btrim(p_name), (select auth.uid())) returning id into v_id;
  insert into public.org_members (org_id, user_id, role, library_view, library_create, library_edit, library_delete, class_create)
  values (v_id, p_owner, 'owner', true, true, true, true, true);
  perform public.fc_admin_write_audit('org.created', 'organization', v_id::text, null, jsonb_build_object('name', btrim(p_name), 'owner', p_owner));
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_create_organization(p_name text, p_owner uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_create_organization(p_name text, p_owner uuid) TO authenticated;

comment on function public.fc_organizations_create_organization(p_name text, p_owner uuid) is '
domain: organizations
primary_entity: organization
purpose: Create organization
reads: auth.users
writes: none
access: authenticated
sync_impact: none
';
