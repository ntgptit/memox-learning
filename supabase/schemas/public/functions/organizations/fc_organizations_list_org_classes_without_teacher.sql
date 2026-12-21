CREATE OR REPLACE FUNCTION public.fc_organizations_list_org_classes_without_teacher(p_org uuid) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select count(*)::integer from public.classes c
  where c.owner_org_id = p_org and c.archived_at is null
    and not exists (select 1 from public.class_members m where m.class_id = c.id and m.role = 'teacher' and m.left_at is null)
$$;

REVOKE ALL ON FUNCTION public.fc_organizations_list_org_classes_without_teacher(p_org uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_organizations_list_org_classes_without_teacher(p_org uuid) is '
domain: organizations
primary_entity: org_classes_without_teacher
purpose: List org classes without teacher
reads: classes, class_members
writes: none
access: internal
sync_impact: none
';
