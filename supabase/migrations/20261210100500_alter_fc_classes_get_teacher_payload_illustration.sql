-- Copy of supabase/schemas/public/functions/classes/fc_classes_get_teacher_payload.sql (WBS 24.N5, ADR 0009): the payload carries illustration_key, so
-- create, update, get, list_my_teaching_classes and fc_organizations_get_org return it. Rollback plan: replace it with the body of the earlier version.

CREATE OR REPLACE FUNCTION public.fc_classes_get_teacher_payload(p_class public.classes) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_class.id,
    'name', p_class.name,
    'join_code', p_class.join_code,
    'join_code_enabled', p_class.join_code_enabled,
    'show_student_list', p_class.show_student_list,
    'illustration_key', p_class.illustration_key,
    'archived_at', p_class.archived_at,
    'created_at', p_class.created_at,
    'student_count', (select count(*) from public.class_members m where m.class_id = p_class.id and m.role = 'student' and m.left_at is null),
    'org_id', p_class.owner_org_id,
    'org_name', (select o.name from public.organizations o where o.id = p_class.owner_org_id)
  )
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_teacher_payload(p_class public.classes) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_teacher_payload(p_class public.classes) is '
domain: classes
primary_entity: teacher_payload
purpose: Get teacher payload
reads: class_members, organizations
writes: none
access: internal
sync_impact: none
';
