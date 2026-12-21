-- Helper: whether the active template groups of a section follow each other from question 1 and add up to the section's question count. Rollback: drop function.

CREATE OR REPLACE FUNCTION public.fc_exams_check_template_ranges(p_section uuid) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  -- The active groups of a section follow each other from question 1 and add up to the questions of the section.
  return coalesce((
    select bool_and(g.first_question = 1 + g.before) and sum(g.question_count) = (select question_count from public.exam_blueprint_sections where id = p_section)
    from (
      select first_question, question_count, coalesce(sum(question_count) over (order by position rows between unbounded preceding and 1 preceding), 0) as before
      from public.exam_blueprint_groups where section_id = p_section and active
    ) g
  ), false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_template_ranges(p_section uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_template_ranges(p_section uuid) is '
domain: exams
primary_entity: group_template
purpose: Check the template groups of a section cover its questions in order
reads: exam_blueprint_groups, exam_blueprint_sections
writes: none
access: internal
sync_impact: none
';
