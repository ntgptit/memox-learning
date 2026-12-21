CREATE OR REPLACE FUNCTION public.fc_exams_save_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer DEFAULT 0) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts := public.fc_exams_get_own_attempt(p_attempt);
  v_answer jsonb := nullif(p_answer, 'null'::jsonb);
begin
  if v_attempt.status <> 'in_progress' then
    return jsonb_build_object('status', 'closed');
  end if;
  if v_attempt.deadline_at is not null and v_attempt.deadline_at + public.fc_exams_get_grace() < now() then
    perform public.fc_exams_grade_exam_attempt(p_attempt, 'expired');
    return jsonb_build_object('status', 'expired');
  end if;
  perform public.fc_exams_get_answer_type(v_attempt, p_question_ref, v_answer);
  if exists (select 1 from public.exam_attempt_answers a where a.attempt_id = p_attempt and a.question_ref = p_question_ref and a.checked_at is not null) then
    return jsonb_build_object('status', 'locked');
  end if;
  insert into public.exam_attempt_answers (attempt_id, question_ref, answer, time_ms)
  values (p_attempt, p_question_ref, v_answer, least(greatest(coalesce(p_time_ms, 0), 0), 86400000))
  on conflict (attempt_id, question_ref) do update
    set answer = excluded.answer, time_ms = greatest(public.exam_attempt_answers.time_ms, excluded.time_ms), saved_at = now();
  update public.exam_attempts set last_activity_at = now() where id = p_attempt;
  return jsonb_build_object('status', 'saved');
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer) TO authenticated;

comment on function public.fc_exams_save_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer) is '
domain: exams
primary_entity: answer
purpose: Save answer
reads: exam_attempt_answers
writes: exam_attempts
access: authenticated
sync_impact: exam_attempts
';
