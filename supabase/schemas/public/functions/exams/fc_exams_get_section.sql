CREATE OR REPLACE FUNCTION public.fc_exams_get_section(p_exam uuid) RETURNS public.exam_blueprint_sections
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select s.* from public.exams e join public.exam_blueprint_sections s on s.blueprint_id = e.blueprint_id
  where e.id = p_exam order by s.position limit 1
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_section(p_exam uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_section(p_exam uuid) is '
domain: exams
primary_entity: section
purpose: Get section
reads: exams, exam_blueprint_sections
writes: none
access: internal
sync_impact: none
';
