CREATE OR REPLACE FUNCTION public.fc_exams_check_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer DEFAULT 0) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts := public.fc_exams_get_own_attempt(p_attempt);
  v_answer jsonb := nullif(p_answer, 'null'::jsonb);
  v_type text;
  v_question record;
  v_row public.exam_attempt_answers;
begin
  if v_attempt.mode <> 'practice' then
    raise exception 'answers of a mock attempt are graded when it is submitted' using errcode = '23514';
  end if;
  if v_attempt.status <> 'in_progress' then
    return jsonb_build_object('status', 'closed');
  end if;
  v_type := public.fc_exams_get_answer_type(v_attempt, p_question_ref, v_answer);
  select k.keys -> q.ref -> 'correct' as correct, coalesce(k.keys -> q.ref ->> 'explanation', '') as explanation, q.group_ref into v_question
  from public.exam_version_index q join public.exam_version_keys k on k.version_id = q.version_id
  where q.version_id = v_attempt.version_id and q.ref = p_question_ref;
  select * into v_row from public.exam_attempt_answers a where a.attempt_id = p_attempt and a.question_ref = p_question_ref;
  if v_row.checked_at is null then
    if v_answer is null then
      raise exception 'choose an answer before checking it' using errcode = '22023';
    end if;
    insert into public.exam_attempt_answers (attempt_id, question_ref, answer, time_ms, checked_at, is_correct)
    values (p_attempt, p_question_ref, v_answer, least(greatest(coalesce(p_time_ms, 0), 0), 86400000), now(), public.fc_exams_check_answer_is_correct(v_type, v_question.correct, v_answer))
    on conflict (attempt_id, question_ref) do update
      set answer = excluded.answer, time_ms = greatest(public.exam_attempt_answers.time_ms, excluded.time_ms), checked_at = excluded.checked_at,
          is_correct = excluded.is_correct, saved_at = now()
    returning * into v_row;
    update public.exam_attempts set last_activity_at = now() where id = p_attempt;
  end if;
  return jsonb_build_object(
    'status', 'checked', 'answer', v_row.answer, 'is_correct', v_row.is_correct,
    'correct', v_question.correct, 'explanation', v_question.explanation,
    'transcript', case
      when not exists (
        select 1 from public.exam_version_index q2
        where q2.version_id = v_attempt.version_id and q2.group_ref = v_question.group_ref
          and not exists (
            select 1 from public.exam_attempt_answers a2
            where a2.attempt_id = v_attempt.id and a2.question_ref = q2.ref and a2.checked_at is not null
          )
      ) then public.fc_exams_get_transcript(v_attempt.version_id, v_question.group_ref)
      else ''
    end
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_check_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer) TO authenticated;

comment on function public.fc_exams_check_answer(p_attempt uuid, p_question_ref text, p_answer jsonb, p_time_ms integer) is '
domain: exams
primary_entity: answer
purpose: Check answer
reads: exam_version_index, exam_version_keys, exam_attempt_answers
writes: exam_attempts
access: authenticated
sync_impact: exam_attempts
';
