CREATE OR REPLACE FUNCTION public.fc_exams_get_overview(p_exam uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_version public.exam_versions;
  v_mine jsonb;
  v_review jsonb;
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_exams_close_overdue_attempts();
  select * into v_version from public.exam_versions where exam_id = p_exam and unpublished_at is null and not trial;
  if not found then
    select v.* into v_version from public.exam_versions v
    where v.exam_id = p_exam and not v.trial and exists (select 1 from public.exam_attempts a where a.version_id = v.id and a.user_id = v_user and not a.trial)
    order by v.version desc limit 1;
    if not found then
      return null;
    end if;
  end if;

  with mine as (
    select a.id, a.version_id, x.version, a.mode, a.skill, coalesce(a.skill, 'full') as scope, a.status, a.started_at, a.deadline_at, a.submitted_at,
      a.last_activity_at, r.total_score, r.max_score, r.correct_count, r.answered_count, r.question_count, r.level, r.duration_ms
    from public.exam_attempts a
    join public.exam_versions x on x.id = a.version_id
    left join public.exam_results r on r.attempt_id = a.id
    where a.user_id = v_user and x.exam_id = p_exam and not a.trial
  )
  select jsonb_build_object(
    'stats', (
      select jsonb_build_object(
        'attempts', count(*), 'closed', count(*) filter (where m.status <> 'in_progress'),
        'correct', coalesce(sum(m.correct_count), 0), 'answered', coalesce(sum(m.answered_count), 0), 'questions', coalesce(sum(m.question_count), 0),
        'duration_ms', coalesce(sum(m.duration_ms), 0), 'last_activity_at', max(m.last_activity_at)
      ) from mine m
    ),
    'open', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'attempt_id', m.id, 'version', m.version, 'mode', m.mode, 'skill', m.skill, 'started_at', m.started_at, 'deadline_at', m.deadline_at,
        'answered', (select count(*) from public.exam_attempt_answers x where x.attempt_id = m.id and x.answer is not null)
      ) order by m.started_at desc), '[]'::jsonb)
      from mine m where m.status = 'in_progress'
    ),
    'scopes', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'scope', s.scope, 'closed', s.closed, 'best', s.best, 'average', s.average,
        'trend', (
          select jsonb_agg(jsonb_build_object(
            'attempt_id', t.id, 'submitted_at', t.submitted_at, 'total_score', t.total_score, 'max_score', t.max_score, 'level', t.level
          ) order by t.submitted_at)
          from (select m.* from mine m where m.scope = s.scope and m.status <> 'in_progress' order by m.submitted_at desc limit 10) t
        )
      ) order by s.scope), '[]'::jsonb)
      from (
        select m.scope, count(*) as closed, max(m.total_score) as best, round(avg(m.total_score))::integer as average
        from mine m where m.status <> 'in_progress' group by m.scope
      ) s
    ),
    'recent', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'attempt_id', t.id, 'version', t.version, 'mode', t.mode, 'skill', t.skill, 'status', t.status, 'started_at', t.started_at,
        'submitted_at', t.submitted_at, 'total_score', t.total_score, 'max_score', t.max_score, 'correct_count', t.correct_count,
        'question_count', t.question_count, 'level', t.level, 'duration_ms', t.duration_ms
      ) order by t.started_at desc), '[]'::jsonb)
      from (select m.* from mine m order by m.started_at desc limit 3) t
    )
  ) into v_mine;

  with answers as (
    select d.item ->> 'ref' as ref, (d.item ->> 'number')::integer as number, d.item ->> 'skill' as skill,
      (d.item ->> 'answered')::boolean as answered, (d.item ->> 'correct')::boolean as correct, (d.item ->> 'time_ms')::bigint as time_ms
    from public.exam_attempts a
    join public.exam_results r on r.attempt_id = a.id
    cross join lateral jsonb_array_elements(r.detail) as d(item)
    where a.user_id = v_user and a.version_id = v_version.id and not a.trial
  ), per_question as (
    select x.ref, x.number, x.skill, count(*) as seen, count(*) filter (where x.answered and not x.correct) as wrong,
      count(*) filter (where not x.answered) as skipped, count(*) filter (where x.correct) as correct, avg(x.time_ms) as average_ms
    from answers x group by x.ref, x.number, x.skill
  )
  select jsonb_build_object(
    'hardest', (
      select jsonb_build_object('ref', q.ref, 'number', q.number, 'count', q.wrong, 'attempt_id', public.fc_exams_review_attempt(v_version.id, q.skill))
      from per_question q where q.wrong > 0 order by q.wrong desc, q.average_ms desc, q.number limit 1
    ),
    'most_skipped', (
      select jsonb_build_object('ref', q.ref, 'number', q.number, 'count', q.skipped, 'attempt_id', public.fc_exams_review_attempt(v_version.id, q.skill))
      from per_question q where q.skipped > 0 order by q.skipped desc, q.number limit 1
    )
  ) into v_review;

  return v_mine || jsonb_build_object(
    'exam', jsonb_build_object('id', p_exam) || (v_version.snapshot -> 'exam'),
    'format', jsonb_build_object('id', (select b.format_id from public.exam_blueprints b where b.id = v_version.blueprint_id)) || (v_version.snapshot -> 'format'),
    'version', jsonb_build_object(
      'id', v_version.id, 'version', v_version.version, 'open', v_version.unpublished_at is null, 'published_at', v_version.published_at,
      'sections', v_version.snapshot -> 'sections', 'features', public.fc_exams_get_version_features(v_version.id),
      'question_count', v_version.total_questions
    ),
    'review', v_review,
    'marks', (
      select jsonb_build_object('bookmarks', count(*) filter (where m.bookmarked), 'notes', count(*) filter (where btrim(m.note) <> ''))
      from public.exam_question_marks m join public.exam_versions x on x.id = m.version_id
      where m.user_id = v_user and x.exam_id = p_exam and not x.trial
    )
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_overview(p_exam uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_overview(p_exam uuid) TO authenticated;

comment on function public.fc_exams_get_overview(p_exam uuid) is '
domain: exams
primary_entity: overview
purpose: Get overview
reads: exam_versions, exam_attempts, exam_results, exam_attempt_answers, exam_blueprints, exam_question_marks
writes: none
access: authenticated
sync_impact: none
';
