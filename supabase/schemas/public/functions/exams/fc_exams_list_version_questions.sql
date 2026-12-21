CREATE OR REPLACE FUNCTION public.fc_exams_list_version_questions(p_version uuid) RETURNS TABLE(ref text, number integer, skill text, group_ref text, type text, points integer, correct jsonb, explanation text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select i.ref, i.number, i.skill, i.group_ref, i.type, i.points, k.keys -> i.ref -> 'correct', coalesce(k.keys -> i.ref ->> 'explanation', '')
  from public.exam_version_index i
  join public.exam_version_keys k on k.version_id = i.version_id
  where i.version_id = p_version
  order by i.number
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_version_questions(p_version uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_list_version_questions(p_version uuid) is '
domain: exams
primary_entity: version_questions
purpose: List version questions
reads: exam_version_index, exam_version_keys
writes: none
access: internal
sync_impact: none
';
