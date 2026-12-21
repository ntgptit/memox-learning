CREATE OR REPLACE FUNCTION public.fc_organizations_get_org(p_org uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_org public.organizations;
begin
  perform public.fc_accounts_assert_permission('orgs.manage');
  select * into v_org from public.organizations where id = p_org;
  if not found then
    raise exception 'unknown organization' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit('org.viewed', 'organization', p_org::text, null, jsonb_build_object('view', 'organization'));
  return jsonb_build_object(
    'organization', jsonb_build_object('id', v_org.id, 'name', v_org.name, 'status', v_org.status, 'created_at', v_org.created_at,
      'allow_copy_on_leave', v_org.allow_copy_on_leave),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'display_name', p.display_name, 'email', u.email::text, 'role', m.role,
          'status', m.status, 'joined_at', m.joined_at, 'class_create', m.class_create, 'library_view', m.library_view,
          'library_create', m.library_create, 'library_edit', m.library_edit, 'library_delete', m.library_delete)
        order by (m.role = 'owner') desc, p.display_name nulls last, m.joined_at)
      from public.org_members m join auth.users u on u.id = m.user_id left join public.user_profiles p on p.user_id = m.user_id
      where m.org_id = p_org), '[]'::jsonb),
    'classes', coalesce((
      select jsonb_agg(public.fc_classes_get_teacher_payload(c) || jsonb_build_object(
          'assignments', coalesce((select jsonb_agg(public.fc_classes_get_assignment_teacher_payload(a) order by a.created_at desc)
                                   from public.class_assignments a where a.class_id = c.id), '[]'::jsonb))
        order by c.archived_at nulls first, c.created_at desc)
      from public.classes c where c.owner_org_id = p_org), '[]'::jsonb),
    'exams', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'code', e.code, 'title', e.title, 'status', e.status, 'archived_at', e.archived_at,
          'updated_at', e.updated_at) order by e.updated_at desc)
      from public.exams e where e.owner_org_id = p_org), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_get_org(p_org uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_organizations_get_org(p_org uuid) TO authenticated;

comment on function public.fc_organizations_get_org(p_org uuid) is '
domain: organizations
primary_entity: org
purpose: Get org
reads: organizations, org_members, auth.users, user_profiles, class_assignments, classes, exams
writes: none
access: authenticated
sync_impact: none
';
