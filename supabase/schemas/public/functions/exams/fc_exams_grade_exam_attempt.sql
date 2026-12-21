CREATE OR REPLACE FUNCTION public.fc_exams_grade_exam_attempt(p_attempt uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
  v_version public.exam_versions;
  v_closed_at timestamptz;
  v_detail jsonb;
  v_sections jsonb;
  v_total integer;
  v_max integer;
  v_correct integer;
  v_answered integer;
  v_count integer;
  v_time bigint;
  v_level integer;
begin
  select * into v_attempt from public.exam_attempts where id = p_attempt for update;
  if not found or v_attempt.status <> 'in_progress' then
    return;
  end if;
  select * into v_version from public.exam_versions where id = v_attempt.version_id;
  v_closed_at := case when p_status = 'expired' then v_attempt.deadline_at else now() end;

  with graded as (
    select q.ref, q.number, q.skill, q.points, a.answer, coalesce(a.time_ms, 0) as time_ms, a.answer is not null as answered,
      public.fc_exams_check_answer_is_correct(q.type, q.correct, a.answer) as correct
    from public.fc_exams_list_version_questions(v_attempt.version_id) q
    left join public.exam_attempt_answers a on a.attempt_id = p_attempt and a.question_ref = q.ref
    where v_attempt.skill is null or q.skill = v_attempt.skill
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'ref', g.ref, 'number', g.number, 'skill', g.skill, 'answer', g.answer, 'answered', g.answered, 'correct', g.correct,
      'points', g.points, 'awarded', case when g.correct then g.points else 0 end, 'time_ms', g.time_ms
    ) order by g.number), '[]'::jsonb),
    coalesce(sum(g.points) filter (where g.correct), 0), coalesce(sum(g.points), 0),
    count(*) filter (where g.correct), count(*) filter (where g.answered), count(*), coalesce(sum(g.time_ms), 0),
    (
      select coalesce(jsonb_agg(jsonb_build_object(
        'skill', s.skill, 'score', s.score, 'max_score', s.max_score, 'correct', s.correct, 'total', s.total, 'answered', s.answered, 'time_ms', s.time_ms
      ) order by s.first_number), '[]'::jsonb)
      from (
        select x.skill, min(x.number) as first_number, coalesce(sum(x.points) filter (where x.correct), 0) as score, sum(x.points) as max_score,
          count(*) filter (where x.correct) as correct, count(*) as total, count(*) filter (where x.answered) as answered, sum(x.time_ms) as time_ms
        from graded x group by x.skill
      ) s
    )
  into v_detail, v_total, v_max, v_correct, v_answered, v_count, v_time, v_sections
  from graded g;

  if v_attempt.mode = 'mock' then
    select max(b.level) into v_level from public.exam_scoring_bands b where b.scale_id = v_version.scale_id and b.min_total <= v_total;
  end if;

  update public.exam_attempts set status = p_status, submitted_at = v_closed_at, last_activity_at = greatest(last_activity_at, v_closed_at) where id = p_attempt;
  insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail)
  values (
    p_attempt, v_version.scale_id, v_total, v_max, v_correct, v_answered, v_count, v_level,
    -- Mock: the time on the server clock. Practice can be paused for days, so its duration is the time spent on the questions.
    case when v_attempt.mode = 'mock' then (extract(epoch from (v_closed_at - v_attempt.started_at)) * 1000)::bigint else v_time end,
    v_sections, v_detail
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_grade_exam_attempt(p_attempt uuid, p_status text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_grade_exam_attempt(p_attempt uuid, p_status text) is '
domain: exams
primary_entity: exam_attempt
purpose: Grade exam attempt
reads: exam_attempts, exam_versions, exam_attempt_answers, exam_scoring_bands
writes: exam_attempts
access: internal
sync_impact: exam_attempts
';
