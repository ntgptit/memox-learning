CREATE OR REPLACE FUNCTION public.fc_exams_list_trials(p_exam uuid) RETURNS TABLE(attempt_id uuid, version_id uuid, version integer, on_draft boolean, mode text, skill text, status text, started_at timestamp with time zone, submitted_at timestamp with time zone, total_score integer, max_score integer, correct_count integer, answered_count integer, question_count integer, level integer, duration_ms bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_overdue_id uuid;
begin
  perform public.fc_exams_assert_exam_writable(p_exam);
  for v_overdue_id in
    select a.id from public.exam_attempts a
    where a.user_id = (select auth.uid()) and a.trial and a.status = 'in_progress' and a.mode = 'mock'
      and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_overdue_id, 'expired');
  end loop;
  return query
  select a.id, v.id, v.version, v.trial, a.mode, a.skill, a.status, a.started_at, a.submitted_at,
    r.total_score, r.max_score, r.correct_count,
    coalesce(r.answered_count, (select count(*) from public.exam_attempt_answers x where x.attempt_id = a.id and x.answer is not null)::integer),
    coalesce(r.question_count, (select count(*) from public.exam_version_index q where q.version_id = v.id and (a.skill is null or q.skill = a.skill))::integer),
    r.level, r.duration_ms
  from public.exam_attempts a
  join public.exam_versions v on v.id = a.version_id
  left join public.exam_results r on r.attempt_id = a.id
  where a.user_id = (select auth.uid()) and a.trial and v.exam_id = p_exam
  order by a.started_at desc, a.id
  limit 50;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_trials(p_exam uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_trials(p_exam uuid) TO authenticated;

comment on function public.fc_exams_list_trials(p_exam uuid) is '
domain: exams
primary_entity: trials
purpose: List trials
reads: exam_attempt_answers, exam_version_index, exam_attempts, exam_versions, exam_results
writes: none
access: authenticated
sync_impact: none
';
