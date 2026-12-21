CREATE OR REPLACE FUNCTION public.fc_exams_review_attempt(p_version uuid, p_skill text) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select a.id from public.exam_attempts a
  where a.user_id = (select auth.uid()) and a.version_id = p_version and a.status <> 'in_progress' and not a.trial and (a.skill is null or a.skill = p_skill)
  order by a.submitted_at desc limit 1
$$;

REVOKE ALL ON FUNCTION public.fc_exams_review_attempt(p_version uuid, p_skill text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_review_attempt(p_version uuid, p_skill text) is '
domain: exams
primary_entity: attempt
purpose: Review attempt
reads: exam_attempts
writes: none
access: internal
sync_impact: none
';
