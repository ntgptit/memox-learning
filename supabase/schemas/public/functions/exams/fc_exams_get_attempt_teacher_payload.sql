CREATE OR REPLACE FUNCTION public.fc_exams_get_attempt_teacher_payload(p_attempt public.exam_attempts, p_result public.exam_results, p_due_at timestamp with time zone) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_attempt.id,
    'assignment_status', p_attempt.assignment_status,
    'assignment_note', p_attempt.assignment_note,
    'status', p_attempt.status,
    'skill', p_attempt.skill,
    'received_at', p_attempt.received_at,
    'submitted_at', p_attempt.submitted_at,
    'late', coalesce(p_attempt.received_at > p_due_at, false),
    'total_score', p_result.total_score,
    'max_score', p_result.max_score,
    'level', p_result.level
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_attempt_teacher_payload(p_attempt public.exam_attempts, p_result public.exam_results, p_due_at timestamp with time zone) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_attempt_teacher_payload(p_attempt public.exam_attempts, p_result public.exam_results, p_due_at timestamp with time zone) is '
domain: exams
primary_entity: attempt_teacher_payload
purpose: Get attempt teacher payload
reads: none
writes: none
access: internal
sync_impact: none
';
