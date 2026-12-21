CREATE OR REPLACE FUNCTION public.fc_exams_get_exam_report(p_exam uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('exams.reports.view')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'version_id', v.id, 'version', v.version, 'unpublished_at', v.unpublished_at,
      -- The paper's number of q1 (TOPIK I reading: 31): the screen numbers the refs from it.
      'first_number', public.fc_exams_get_paper_number(v.snapshot, 1),
      'attempts', a.attempts, 'finished', a.finished, 'mock_finished', a.mock_finished, 'practice_finished', a.practice_finished,
      'average_score', a.average_score, 'best_score', a.best_score,
      'questions', coalesce((
        select jsonb_object_agg(d.ref, jsonb_build_object('answered', d.answered, 'correct', d.correct))
        from (
          select e ->> 'ref' as ref,
            count(*) filter (where (e ->> 'answered')::boolean) as answered,
            count(*) filter (where (e ->> 'correct')::boolean) as correct
          from public.exam_attempts t
          join public.exam_results r on r.attempt_id = t.id
          cross join lateral jsonb_array_elements(r.detail) e
          where t.version_id = v.id and not t.trial
          group by e ->> 'ref'
        ) d
      ), '{}'::jsonb)
    ) order by v.version desc)
    from public.exam_versions v
    cross join lateral (
      select count(t.id) as attempts,
        count(r.attempt_id) as finished,
        count(r.attempt_id) filter (where t.mode = 'mock') as mock_finished,
        count(r.attempt_id) filter (where t.mode = 'practice') as practice_finished,
        round(avg(r.total_score) filter (where t.mode = 'mock' and t.skill is null), 1) as average_score,
        max(r.total_score) filter (where t.mode = 'mock' and t.skill is null) as best_score
      from public.exam_attempts t
      left join public.exam_results r on r.attempt_id = t.id
      where t.version_id = v.id and not t.trial
    ) a
    where v.exam_id = p_exam and not v.trial
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_exam_report(p_exam uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_exam_report(p_exam uuid) TO authenticated;

comment on function public.fc_exams_get_exam_report(p_exam uuid) is '
domain: exams
primary_entity: exam_report
purpose: Get exam report
reads: exam_attempts, exam_results, exam_versions
writes: none
access: authenticated
sync_impact: none
';
