CREATE OR REPLACE FUNCTION public.fc_classes_get_assignment_progress(p_assignment public.class_assignments) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with granted as (
    select distinct p.user_id
    from public.class_member_periods p
    where p.class_id = p_assignment.class_id and public.fc_classes_get_assignment_period_grants(p_assignment, p)
  )
  select jsonb_build_object(
    'assigned_count', (select count(*) from granted),
    'done_count', (
      select count(distinct x.user_id) from public.exam_attempts x join granted g on g.user_id = x.user_id
      where x.assignment_id = p_assignment.id and x.assignment_status = 'counted'
    ),
    'pending_count', (
      select count(*) from public.exam_attempts x join granted g on g.user_id = x.user_id
      where x.assignment_id = p_assignment.id and x.assignment_status = 'pending_verification'
    )
  )
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_assignment_progress(p_assignment public.class_assignments) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_assignment_progress(p_assignment public.class_assignments) is '
domain: classes
primary_entity: assignment_progress
purpose: Get assignment progress
reads: class_member_periods, exam_attempts
writes: none
access: internal
sync_impact: none
';
