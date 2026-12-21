CREATE OR REPLACE FUNCTION public.fc_exams_get_attempt_payload(p_attempt public.exam_attempts) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'attempt', public.fc_exams_get_attempt_json(p_attempt, v.exam_id),
    'server_now', now(),
    'exam', v.snapshot -> 'exam',
    'format', v.snapshot -> 'format',
    'version', v.version,
    'sections', public.fc_exams_list_scope_sections(v.snapshot, p_attempt.skill),
    'groups', public.fc_exams_list_scope_groups(v.snapshot, p_attempt.skill),
    'answers', coalesce((
      select jsonb_agg(
        jsonb_build_object('ref', a.question_ref, 'answer', a.answer, 'time_ms', a.time_ms, 'checked', a.checked_at is not null, 'is_correct', a.is_correct)
        || case when a.checked_at is null then '{}'::jsonb else jsonb_build_object(
          'correct', q.correct, 'explanation', q.explanation,
          'transcript', case
            when p_attempt.status <> 'in_progress' or not exists (
              select 1 from public.exam_version_index q2
              where q2.version_id = v.id and q2.group_ref = q.group_ref
                and not exists (
                  select 1 from public.exam_attempt_answers a2
                  where a2.attempt_id = p_attempt.id and a2.question_ref = q2.ref and a2.checked_at is not null
                )
            ) then public.fc_exams_get_transcript(v.id, q.group_ref)
            else ''
          end
        ) end
      )
      from public.exam_attempt_answers a join public.fc_exams_list_version_questions(v.id) q on q.ref = a.question_ref
      where a.attempt_id = p_attempt.id
    ), '[]'::jsonb),
    'marks', public.fc_exams_get_marks_json(v.id)
  )
  from public.exam_versions v
  where v.id = p_attempt.version_id
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_attempt_payload(p_attempt public.exam_attempts) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_attempt_payload(p_attempt public.exam_attempts) is '
domain: exams
primary_entity: attempt_payload
purpose: Get attempt payload
reads: exam_attempt_answers, exam_versions
writes: none
access: internal
sync_impact: none
';
