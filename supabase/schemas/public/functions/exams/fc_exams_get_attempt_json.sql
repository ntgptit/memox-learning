CREATE OR REPLACE FUNCTION public.fc_exams_get_attempt_json(p_attempt public.exam_attempts, p_exam_id uuid) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_attempt.id, 'exam_id', p_exam_id, 'version_id', p_attempt.version_id, 'mode', p_attempt.mode, 'skill', p_attempt.skill,
    'status', p_attempt.status, 'started_at', p_attempt.started_at, 'deadline_at', p_attempt.deadline_at, 'submitted_at', p_attempt.submitted_at, 'trial', p_attempt.trial,
    'last_question_ref', p_attempt.last_question_ref, 'audio_positions', coalesce(p_attempt.audio_positions, '{}'::jsonb)
  )
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_attempt_json(p_attempt public.exam_attempts, p_exam_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_attempt_json(p_attempt public.exam_attempts, p_exam_id uuid) is '
domain: exams
primary_entity: attempt_json
purpose: Get attempt json
reads: none
writes: none
access: internal
sync_impact: none
';
