CREATE OR REPLACE FUNCTION public.fc_classes_check_assign_exam(p_version uuid, p_class uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
      select 1 from public.exam_versions v
      where v.id = p_version and not v.trial and v.unpublished_at is null
    )
    and exists (select 1 from public.classes c where c.id = p_class and c.archived_at is null)
    and public.fc_classes_check_class_teacher(p_class)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_check_assign_exam(p_version uuid, p_class uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_check_assign_exam(p_version uuid, p_class uuid) TO authenticated;

comment on function public.fc_classes_check_assign_exam(p_version uuid, p_class uuid) is '
domain: classes
primary_entity: assign_exam
purpose: Check assign exam
reads: exam_versions, classes
writes: none
access: authenticated
sync_impact: none
';
