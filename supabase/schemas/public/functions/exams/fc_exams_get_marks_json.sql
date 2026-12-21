CREATE OR REPLACE FUNCTION public.fc_exams_get_marks_json(p_version uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object('ref', m.question_ref, 'bookmarked', m.bookmarked, 'note', m.note)), '[]'::jsonb)
  from public.exam_question_marks m where m.user_id = (select auth.uid()) and m.version_id = p_version
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_marks_json(p_version uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_marks_json(p_version uuid) is '
domain: exams
primary_entity: marks_json
purpose: Get marks json
reads: exam_question_marks
writes: none
access: internal
sync_impact: none
';
