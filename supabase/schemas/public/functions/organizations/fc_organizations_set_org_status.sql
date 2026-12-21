CREATE OR REPLACE FUNCTION public.fc_organizations_set_org_status(p_org uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old text;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  select status into v_old from public.organizations where id = p_org for update;
  if not found then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  if p_status is null or p_status not in ('active', 'suspended') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  if v_old = p_status then
    return;
  end if;
  update public.organizations set status = p_status, updated_at = now() where id = p_org;
  perform public.fc_admin_write_audit('org.status_changed', 'organization', p_org::text, jsonb_build_object('status', v_old), jsonb_build_object('status', p_status));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_set_org_status(p_org uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_set_org_status(p_org uuid, p_status text) TO authenticated;

comment on function public.fc_organizations_set_org_status(p_org uuid, p_status text) is '
domain: organizations
primary_entity: org_status
purpose: Set org status
reads: organizations
writes: organizations
access: authenticated
sync_impact: none
';
