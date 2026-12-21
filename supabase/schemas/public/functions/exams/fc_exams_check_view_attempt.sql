CREATE OR REPLACE FUNCTION public.fc_exams_check_view_attempt(p_attempt uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1
    from public.exam_attempts x
    join public.class_assignments a on a.id = x.assignment_id
    where x.id = p_attempt
      and x.assignment_status in ('counted', 'pending_verification')
      and public.fc_classes_check_class_teacher(a.class_id)
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_view_attempt(p_attempt uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_check_view_attempt(p_attempt uuid) TO authenticated;

comment on function public.fc_exams_check_view_attempt(p_attempt uuid) is '
domain: exams
primary_entity: view_attempt
purpose: Check view attempt
reads: exam_attempts, class_assignments
writes: none
access: authenticated
sync_impact: none
';
