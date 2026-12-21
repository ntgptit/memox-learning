CREATE OR REPLACE FUNCTION public.fc_organizations_end_org_membership(p_org uuid, p_user uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  delete from public.org_members where org_id = p_org and user_id = p_user;
  if not found then
    raise exception 'not a member of the organization' using errcode = '22023';
  end if;
  update public.class_members m set left_at = now()
  from public.classes c
  where c.id = m.class_id and c.owner_org_id = p_org and m.user_id = p_user and m.role = 'teacher' and m.left_at is null;
  update public.class_member_periods p set left_at = now()
  from public.classes c
  where c.id = p.class_id and c.owner_org_id = p_org and p.user_id = p_user and p.role = 'teacher' and p.left_at is null;
  perform public.fc_admin_write_audit('org.member_left', 'organization', p_org::text, jsonb_build_object('user', p_user), null, p_reason);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_end_org_membership(p_org uuid, p_user uuid, p_reason text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_end_org_membership(p_org uuid, p_user uuid, p_reason text) is '
domain: organizations
primary_entity: org_membership
purpose: End org membership
reads: org_members, classes
writes: org_members, class_members, class_member_periods
access: internal
sync_impact: none
';
