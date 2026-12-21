CREATE OR REPLACE FUNCTION public.fc_classes_list_my_assignments() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id,
      'class_id', c.id,
      'class_name', c.name,
      'exam_id', v.exam_id,
      'exam_title', v.snapshot -> 'exam' ->> 'title',
      'version_id', a.version_id,
      'mode', a.mode,
      'opens_at', a.opens_at,
      'due_at', a.due_at,
      'max_attempts', a.max_attempts,
      'grading_policy', a.grading_policy,
      'created_at', a.created_at,
      'status', public.fc_classes_get_assignment_status(a, c.archived_at),
      'counted_attempts', counted.n,
      'attempts_left', case when a.max_attempts is null then null else greatest(a.max_attempts - counted.n, 0) end,
      'score', public.fc_classes_get_assignment_learner_score(a, p.user_id))
    order by a.due_at nulls last, a.created_at desc, a.id), '[]'::jsonb)
  from public.class_member_periods p
  join public.class_assignments a on a.class_id = p.class_id
  join public.classes c on c.id = a.class_id
  join public.exam_versions v on v.id = a.version_id
  cross join lateral (
    select count(*)::int as n from public.exam_attempts x
    where x.assignment_id = a.id and x.user_id = p.user_id and x.assignment_status = 'counted'
  ) counted
  where p.user_id = (select auth.uid()) and p.left_at is null and p.role = 'student'
    and a.revoked_at is null
    and public.fc_classes_get_assignment_period_grants(a, p)
    and public.fc_classes_check_assignment_target_open(a, p.user_id)
$$;

REVOKE ALL ON FUNCTION public.fc_classes_list_my_assignments() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_list_my_assignments() TO authenticated;

comment on function public.fc_classes_list_my_assignments() is '
domain: classes
primary_entity: my_assignments
purpose: List my assignments
reads: class_member_periods, class_assignments, classes, exam_versions, exam_attempts
writes: none
access: authenticated
sync_impact: none
';
