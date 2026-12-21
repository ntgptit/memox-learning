CREATE OR REPLACE FUNCTION public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old text;
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  perform public.fc_organizations_assert_org_active(p_org);
  if p_status is null or p_status not in ('active', 'suspended') then
    raise exception 'unknown status' using errcode = '22023';
  end if;
  select m.status into v_old from public.org_members m where m.org_id = p_org and m.user_id = p_user and m.role = 'teacher' for update;
  if not found then
    raise exception 'unknown teacher of the organization' using errcode = '22023';
  end if;
  if v_old = p_status then
    return;
  end if;
  update public.org_members
  set status = p_status,
      suspended_at = case when p_status = 'suspended' then now() end,
      suspended_by = case when p_status = 'suspended' then (select auth.uid()) end
  where org_id = p_org and user_id = p_user;
  perform public.fc_admin_write_audit(case p_status when 'suspended' then 'org.teaching_suspended' else 'org.teaching_restored' end,
    'org_member', p_user::text, jsonb_build_object('org_id', p_org, 'status', v_old), jsonb_build_object('org_id', p_org, 'status', p_status));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) TO authenticated;

comment on function public.fc_organizations_set_org_member_status(p_org uuid, p_user uuid, p_status text) is '
domain: organizations
primary_entity: org_member_status
purpose: The owner suspends or restores a teacher''s teaching in the organization (E38, ORG-04), audited
reads: org_members, organizations
writes: org_members, admin_audit_logs
access: authenticated
sync_impact: none
';
