CREATE OR REPLACE FUNCTION public.fc_organizations_resolve_org_takeover(p_org uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if p_org is not null and public.fc_organizations_list_org_classes_without_teacher(p_org) = 0 then
    perform public.fc_notifications_resolve_notifications('organization_takeover', p_org);
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_resolve_org_takeover(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_resolve_org_takeover(p_org uuid) is '
domain: organizations
primary_entity: org_takeover
purpose: Resolve org takeover
reads: none
writes: none
access: internal
sync_impact: none
';
