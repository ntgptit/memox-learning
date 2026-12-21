CREATE OR REPLACE FUNCTION public.fc_exams_get_my_progress(p_format uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_exams_close_overdue_attempts();
  return (
    select coalesce(jsonb_agg(p.point order by p.submitted_at), '[]'::jsonb)
    from (
      select a.submitted_at, jsonb_build_object(
        'attempt_id', a.id, 'exam_code', v.snapshot -> 'exam' ->> 'code', 'exam_title', v.snapshot -> 'exam' ->> 'title', 'submitted_at', a.submitted_at,
        'total_score', r.total_score, 'max_score', r.max_score, 'level', r.level, 'sections', r.section_scores,
        'blueprint_version', v.snapshot -> 'blueprint' -> 'version', 'scale_version', (select s.version from public.exam_scoring_scales s where s.id = v.scale_id)
      ) as point
      from public.exam_attempts a
      join public.exam_versions v on v.id = a.version_id
      join public.exam_blueprints b on b.id = v.blueprint_id
      join public.exam_results r on r.attempt_id = a.id
      where a.user_id = (select auth.uid()) and a.mode = 'mock' and a.skill is null and not a.trial and b.format_id = p_format
      order by a.submitted_at desc limit 50
    ) p
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_my_progress(p_format uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_my_progress(p_format uuid) TO authenticated;

comment on function public.fc_exams_get_my_progress(p_format uuid) is '
domain: exams
primary_entity: my_progress
purpose: Get my progress
reads: exam_scoring_scales, exam_attempts, exam_versions, exam_blueprints, exam_results
writes: none
access: authenticated
sync_impact: none
';
