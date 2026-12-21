CREATE OR REPLACE FUNCTION public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_before jsonb;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  if not exists (select 1 from public.organizations where id = p_org) then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_new_owner) then
    raise exception 'unknown owner' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(m.user_id order by m.user_id), '[]'::jsonb) into v_before from public.org_members m where m.org_id = p_org and m.role = 'owner';
  insert into public.org_members (org_id, user_id, role, library_view, library_create, library_edit, library_delete, class_create, status, suspended_at, suspended_by)
  values (p_org, p_new_owner, 'owner', true, true, true, true, true, 'active', null, null)
  on conflict (org_id, user_id) do update
    set role = 'owner', library_view = true, library_create = true, library_edit = true, library_delete = true, class_create = true,
        status = 'active', suspended_at = null, suspended_by = null;
  update public.org_members set role = 'teacher' where org_id = p_org and role = 'owner' and user_id <> p_new_owner;
  perform public.fc_admin_write_audit('org.owner_transferred', 'organization', p_org::text, jsonb_build_object('owners', v_before), jsonb_build_object('owners', jsonb_build_array(p_new_owner)));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) TO authenticated;

comment on function public.fc_organizations_transfer_owner(p_org uuid, p_new_owner uuid) is '
domain: organizations
primary_entity: owner
purpose: Transfer owner
reads: organizations, auth.users, org_members
writes: org_members
access: authenticated
sync_impact: none
';
