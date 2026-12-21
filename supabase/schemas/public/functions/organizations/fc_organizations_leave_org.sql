CREATE OR REPLACE FUNCTION public.fc_organizations_leave_org(p_org uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_organizations_end_org_membership(p_org, (select auth.uid()), 'left');
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_leave_org(p_org uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_leave_org(p_org uuid) TO authenticated;

comment on function public.fc_organizations_leave_org(p_org uuid) is '
domain: organizations
primary_entity: org
purpose: Leave org
reads: none
writes: none
access: authenticated
sync_impact: none
';
