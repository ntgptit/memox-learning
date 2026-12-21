CREATE OR REPLACE FUNCTION public.fc_classes_get_assignment_learner_score(p_assignment public.class_assignments, p_user uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object('attempt_id', x.id, 'total_score', r.total_score, 'max_score', r.max_score, 'level', r.level, 'skill', x.skill)
  from public.exam_attempts x
  join public.exam_results r on r.attempt_id = x.id
  where x.assignment_id = p_assignment.id and x.user_id = p_user and x.assignment_status = 'counted'
  order by
    case when p_assignment.grading_policy = 'highest' then r.total_score::numeric / nullif(r.max_score, 0) end desc nulls last,
    case when p_assignment.grading_policy = 'highest' then r.total_score end desc nulls last,
    case when p_assignment.grading_policy = 'latest' then x.received_at end desc nulls last,
    case when p_assignment.grading_policy = 'latest' then x.id end desc,
    x.received_at, x.id
  limit 1
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_assignment_learner_score(p_assignment public.class_assignments, p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_assignment_learner_score(p_assignment public.class_assignments, p_user uuid) is '
domain: classes
primary_entity: assignment_learner_score
purpose: Get assignment learner score
reads: exam_attempts, exam_results
writes: none
access: internal
sync_impact: none
';
