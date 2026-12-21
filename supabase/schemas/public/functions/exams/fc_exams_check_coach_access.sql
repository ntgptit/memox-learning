CREATE OR REPLACE FUNCTION public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
  v_answer public.exam_attempt_answers;
  v_question record;
  v_transcript text;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_attempt from public.exam_attempts a where a.id = p_attempt_id and a.user_id = (select auth.uid());
  if not found then
    raise exception 'unknown attempt' using errcode = '22023';
  end if;
  if v_attempt.status not in ('submitted', 'expired') and v_attempt.mode <> 'practice' then
    raise exception 'attempt_in_progress' using errcode = '22023';
  end if;
  select q.ref, q.group_ref, q.type, q.skill, k.keys -> q.ref -> 'correct' as correct, coalesce(k.keys -> q.ref ->> 'explanation', '') as explanation
  into v_question
  from public.exam_version_index q join public.exam_version_keys k on k.version_id = q.version_id
  where q.version_id = v_attempt.version_id and q.ref = p_question_ref
    and (v_attempt.skill is null or q.skill = v_attempt.skill);
  if v_question.ref is null then
    raise exception 'unknown question' using errcode = '22023';
  end if;
  select * into v_answer from public.exam_attempt_answers a where a.attempt_id = v_attempt.id and a.question_ref = p_question_ref;
  if v_attempt.status not in ('submitted', 'expired') and v_answer.checked_at is null then
    return jsonb_build_object('allowed', false, 'reason', 'not_revealed');
  end if;
  if v_attempt.status in ('submitted', 'expired') or not exists (
    select 1 from public.exam_version_index q2
    where q2.version_id = v_attempt.version_id and q2.group_ref = v_question.group_ref
      and not exists (
        select 1 from public.exam_attempt_answers a2
        where a2.attempt_id = v_attempt.id and a2.question_ref = q2.ref and a2.checked_at is not null
      )
  ) then
    v_transcript := public.fc_exams_get_transcript(v_attempt.version_id, v_question.group_ref);
  end if;
  return jsonb_build_object(
    'allowed', true,
    'versionId', v_attempt.version_id,
    'questionRef', v_question.ref,
    'skill', v_question.skill,
    'type', v_question.type,
    'rightAnswer', v_question.correct,
    'explanation', v_question.explanation,
    'transcript', v_transcript,
    'userAnswer', v_answer.answer,
    'isCorrect', public.fc_exams_check_answer_is_correct(v_question.type, v_question.correct, v_answer.answer),
    'question', (
      select jsonb_build_object('prompt', coalesce(q.item ->> 'prompt', ''), 'options', coalesce(q.item -> 'options', '[]'::jsonb),
        'passage', coalesce(g.item ->> 'body', ''), 'instruction', coalesce(g.item ->> 'instruction', ''))
      from public.exam_versions v
      cross join lateral jsonb_array_elements(v.snapshot -> 'groups') as g(item)
      cross join lateral jsonb_array_elements(g.item -> 'questions') as q(item)
      where v.id = v_attempt.version_id and q.item ->> 'ref' = p_question_ref
      limit 1
    )
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) TO authenticated;

comment on function public.fc_exams_check_coach_access(p_attempt_id uuid, p_question_ref text) is '
domain: exams
primary_entity: coach_access
purpose: Check that the signed-in learner may see the AI coach for a question of the section of their attempt (own attempt, submitted or expired, or the question already checked in a practice attempt; never an unfinished mock, whatever the device marked as checked) and return its key, explanation, transcript (null while its listening group still has an unchecked question), answer and whether the answer is right
reads: exam_attempts, exam_attempt_answers, exam_version_index, exam_version_keys, exam_version_transcripts, exam_versions
writes: none
access: authenticated
sync_impact: none
';
