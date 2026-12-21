CREATE OR REPLACE FUNCTION public.fc_classes_check_class_teacher(p_class uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_classes_check_class_teacher_of((select auth.uid()), p_class)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_class_teacher(p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_check_class_teacher(p_class uuid) TO authenticated;

comment on function public.fc_classes_check_class_teacher(p_class uuid) is '
domain: classes
primary_entity: class_teacher
purpose: Check class teacher
reads: classes, class_members, org_members
writes: none
access: authenticated
sync_impact: none
';
