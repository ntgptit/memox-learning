CREATE OR REPLACE FUNCTION public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_organizations_assert_org_owner(p_org);
  perform public.fc_organizations_assert_org_active(p_org);
  perform public.fc_organizations_end_org_membership(p_org, p_user, 'removed by the owner');
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) TO authenticated;

comment on function public.fc_organizations_remove_org_member(p_org uuid, p_user uuid) is '
domain: organizations
primary_entity: org_member
purpose: Remove org member
reads: none
writes: none
access: authenticated
sync_impact: none
';
