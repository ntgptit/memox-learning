CREATE OR REPLACE FUNCTION public.fc_organizations_get_org_assignment_results(p_assignment uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_org uuid;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  select c.owner_org_id into v_org
  from public.class_assignments a join public.classes c on c.id = a.class_id
  where a.id = p_assignment;
  if v_org is null then
    -- Unknown, or a personal class: not organisation data.
    raise exception 'not an assignment of an organization' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('org.viewed', 'organization', v_org::text, null, jsonb_build_object('view', 'assignment_results', 'assignment', p_assignment));
  return public.fc_classes_get_assignment_results(p_assignment);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_get_org_assignment_results(p_assignment uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_get_org_assignment_results(p_assignment uuid) TO authenticated;

comment on function public.fc_organizations_get_org_assignment_results(p_assignment uuid) is '
domain: organizations
primary_entity: org_assignment_results
purpose: Get org assignment results
reads: class_assignments, classes
writes: none
access: authenticated
sync_impact: none
';
