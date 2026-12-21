-- Admin view of the template groups of a frame, for the template management screen. Rollback: drop function.

CREATE OR REPLACE FUNCTION public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_admin_role();
  if not exists (select 1 from public.exam_blueprints where id = p_blueprint_id) then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', g.id, 'position', g.position, 'label', g.label, 'first_question', g.first_question, 'question_count', g.question_count,
        'instruction', g.instruction, 'has_example', g.has_example, 'has_passage', g.has_passage, 'has_passage_image', g.has_passage_image,
        'has_transcript', g.has_transcript, 'question_content', g.question_content, 'option_kind', g.option_kind,
        'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode, 'section_id', s.id, 'skill', s.skill,
        'consistent', public.fc_exams_check_template_ranges(s.id),
        'used_by', (select count(*) from public.question_groups q where q.template_group_id = g.id))
      order by s.position, g.position)
    from public.exam_blueprint_sections s
    join public.exam_blueprint_groups g on g.section_id = s.id and g.active
    where s.blueprint_id = p_blueprint_id
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) TO authenticated;

comment on function public.fc_exams_list_group_templates_manage(p_blueprint_id uuid) is '
domain: exams
primary_entity: group_template
purpose: List the active template groups of a frame with how many exam groups use each and whether the ranges are consistent (admin)
reads: exam_blueprints, exam_blueprint_sections, exam_blueprint_groups, question_groups
writes: none
access: admin
sync_impact: none
';
