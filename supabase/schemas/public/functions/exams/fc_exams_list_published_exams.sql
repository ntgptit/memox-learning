CREATE OR REPLACE FUNCTION public.fc_exams_list_published_exams(p_format uuid, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0) RETURNS TABLE(exam_id uuid, version_id uuid, version integer, code text, title text, kind text, published_at timestamp with time zone, sections jsonb, features jsonb, question_count bigint, my_attempts bigint, my_best_score integer, my_best_max integer, my_open_attempts bigint, total bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return query
  select v.exam_id, v.id, v.version, v.snapshot -> 'exam' ->> 'code', v.snapshot -> 'exam' ->> 'title',
    -- TPK-KIND-01: versions published before the split carry no kind and are tests.
    coalesce(v.snapshot -> 'exam' ->> 'kind', 'test'), v.published_at,
    v.snapshot -> 'sections', public.fc_exams_get_version_features(v.id),
    v.total_questions::bigint,
    mine.attempts, best.total_score, best.max_score, mine.open_attempts,
    count(*) over ()
  from public.exam_versions v
  join public.exam_blueprints b on b.id = v.blueprint_id
  left join lateral (
    select count(*) as attempts, count(*) filter (where a.status = 'in_progress') as open_attempts
    from public.exam_attempts a join public.exam_versions x on x.id = a.version_id
    where a.user_id = (select auth.uid()) and x.exam_id = v.exam_id and not a.trial
  ) mine on true
  left join lateral (
    select r.total_score, r.max_score
    from public.exam_attempts a join public.exam_versions x on x.id = a.version_id join public.exam_results r on r.attempt_id = a.id
    where a.user_id = (select auth.uid()) and x.exam_id = v.exam_id and a.mode = 'mock' and a.skill is null and not a.trial
    order by r.total_score desc, a.submitted_at desc limit 1
  ) best on true
  where v.unpublished_at is null and b.format_id = p_format
  order by v.published_at desc, v.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_published_exams(p_format uuid, p_limit integer, p_offset integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_published_exams(p_format uuid, p_limit integer, p_offset integer) TO authenticated;

comment on function public.fc_exams_list_published_exams(p_format uuid, p_limit integer, p_offset integer) is '
domain: exams
primary_entity: published_exams
purpose: List published exams
reads: exam_versions, exam_blueprints, exam_attempts, exam_results
writes: none
access: authenticated
sync_impact: none
';
