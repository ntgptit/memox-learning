CREATE OR REPLACE FUNCTION public.fc_classes_get_assignment_attempt(p_attempt uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
  v_assignment public.class_assignments;
  v_result public.exam_results;
begin
  perform public.fc_accounts_assert_signed_in();
  if p_attempt is null or not public.fc_exams_check_view_attempt(p_attempt) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  select * into v_attempt from public.exam_attempts x where x.id = p_attempt;
  select * into v_assignment from public.class_assignments a where a.id = v_attempt.assignment_id;
  select * into v_result from public.exam_results r where r.attempt_id = p_attempt;
  return jsonb_build_object(
    'id', v_attempt.id,
    'assignment_id', v_attempt.assignment_id,
    'class_id', v_assignment.class_id,
    'user_id', v_attempt.user_id,
    'display_name', (select pr.display_name from public.user_profiles pr where pr.user_id = v_attempt.user_id),
    'version_id', v_attempt.version_id,
    'mode', v_attempt.mode,
    'skill', v_attempt.skill,
    'status', v_attempt.status,
    'assignment_status', v_attempt.assignment_status,
    'assignment_note', v_attempt.assignment_note,
    'received_at', v_attempt.received_at,
    'registered_at', v_attempt.registered_at,
    'late', coalesce(v_attempt.received_at > v_assignment.due_at, false),
    'verified_by', v_attempt.verified_by,
    'verified_at', v_attempt.verified_at,
    'verification_note', v_attempt.verification_note,
    'device', jsonb_build_object(
      'started_at', v_attempt.started_at,
      'started_server_time', v_attempt.started_server_time,
      'deadline_at', v_attempt.deadline_at,
      'submitted_at', v_attempt.submitted_at,
      'last_activity_at', v_attempt.last_activity_at),
    'result', case when v_result.attempt_id is null then null else jsonb_build_object(
      'total_score', v_result.total_score,
      'max_score', v_result.max_score,
      'correct_count', v_result.correct_count,
      'answered_count', v_result.answered_count,
      'question_count', v_result.question_count,
      'level', v_result.level,
      'duration_ms', v_result.duration_ms,
      'section_scores', v_result.section_scores,
      'detail', v_result.detail,
      'graded_at', v_result.graded_at) end
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_assignment_attempt(p_attempt uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_get_assignment_attempt(p_attempt uuid) TO authenticated;

comment on function public.fc_classes_get_assignment_attempt(p_attempt uuid) is '
domain: classes
primary_entity: assignment_attempt
purpose: Get assignment attempt
reads: exam_attempts, class_assignments, exam_results, user_profiles
writes: none
access: authenticated
sync_impact: none
';
