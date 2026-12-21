CREATE OR REPLACE FUNCTION public.fc_exams_list_my_attempts(p_format uuid DEFAULT NULL::uuid, p_exam uuid DEFAULT NULL::uuid, p_state text DEFAULT NULL::text, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0) RETURNS TABLE(attempt_id uuid, exam_id uuid, exam_code text, exam_title text, format_id uuid, format_code text, version_id uuid, version integer, is_current_version boolean, mode text, skill text, status text, started_at timestamp with time zone, deadline_at timestamp with time zone, submitted_at timestamp with time zone, total_score integer, max_score integer, correct_count integer, answered_count integer, question_count integer, level integer, duration_ms bigint, blueprint_version integer, scale_version integer, total bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_exams_close_overdue_attempts();
  return query
  select a.id, v.exam_id, v.snapshot -> 'exam' ->> 'code', v.snapshot -> 'exam' ->> 'title', b.format_id, v.snapshot -> 'format' ->> 'code',
    v.id, v.version, v.unpublished_at is null, a.mode, a.skill, a.status, a.started_at, a.deadline_at, a.submitted_at,
    r.total_score, r.max_score, r.correct_count,
    coalesce(r.answered_count, (select count(*) from public.exam_attempt_answers x where x.attempt_id = a.id and x.answer is not null)::integer),
    coalesce(r.question_count, (select count(*) from public.exam_version_index q where q.version_id = v.id and (a.skill is null or q.skill = a.skill))::integer),
    r.level, r.duration_ms, (v.snapshot -> 'blueprint' ->> 'version')::integer, (select s.version from public.exam_scoring_scales s where s.id = v.scale_id),
    count(*) over ()
  from public.exam_attempts a
  join public.exam_versions v on v.id = a.version_id
  join public.exam_blueprints b on b.id = v.blueprint_id
  left join public.exam_results r on r.attempt_id = a.id
  where a.user_id = (select auth.uid()) and not a.trial
    and (p_format is null or b.format_id = p_format)
    and (p_exam is null or v.exam_id = p_exam)
    and (p_state is null or (p_state = 'open') = (a.status = 'in_progress'))
  order by a.started_at desc, a.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_attempts(p_format uuid, p_exam uuid, p_state text, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_attempts(p_format uuid, p_exam uuid, p_state text, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_exams_list_my_attempts(p_format uuid, p_exam uuid, p_state text, p_limit integer, p_offset integer) is '
domain: exams
primary_entity: my_attempts
purpose: List my attempts
reads: exam_attempt_answers, exam_version_index, exam_scoring_scales, exam_attempts, exam_versions, exam_blueprints, exam_results
writes: none
access: authenticated
sync_impact: none
';
