CREATE OR REPLACE FUNCTION public.fc_exams_submit_attempt(p_attempt uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts := public.fc_exams_get_own_attempt(p_attempt);
  v_status text;
begin
  if v_attempt.status = 'in_progress' then
    perform public.fc_exams_grade_exam_attempt(
      p_attempt,
      case when v_attempt.deadline_at is not null and v_attempt.deadline_at + public.fc_exams_get_grace() < now() then 'expired' else 'submitted' end
    );
  end if;
  select a.status into v_status from public.exam_attempts a where a.id = p_attempt;
  return jsonb_build_object('attempt_id', p_attempt, 'status', v_status);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_submit_attempt(p_attempt uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_submit_attempt(p_attempt uuid) TO authenticated;

comment on function public.fc_exams_submit_attempt(p_attempt uuid) is '
domain: exams
primary_entity: attempt
purpose: Submit attempt
reads: exam_attempts
writes: none
access: authenticated
sync_impact: none
';
