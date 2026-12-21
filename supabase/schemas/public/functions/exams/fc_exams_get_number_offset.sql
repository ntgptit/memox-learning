CREATE OR REPLACE FUNCTION public.fc_exams_get_number_offset(p_exam uuid) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((public.fc_exams_get_section(p_exam)).first_number, 1) - 1
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_number_offset(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_number_offset(p_exam uuid) is '
domain: exams
primary_entity: number_offset
purpose: What to add to the place of a question in an exam (from 1) to get the number the paper prints on it (TOPIK I reading: 30)
reads: exams, exam_blueprint_sections
writes: none
access: internal
sync_impact: none
';
