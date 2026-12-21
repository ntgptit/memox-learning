-- fc_exams_apply_group_templates refuses a frame whose active template groups do not follow each other from question 1 and add up to the section's questions.
-- Rollback: restore the previous body (20261123101500_create_fc_exams_apply_group_templates.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_apply_group_templates(p_exam uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_template record;
  v_group uuid;
  v_groups uuid[] := '{}';
  v_templates uuid[] := '{}';
  v_count integer;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_lock_exam(p_exam);
  select * into v_exam from public.exams where id = p_exam;
  if not exists (
    select 1 from public.exam_blueprint_groups g join public.exam_blueprint_sections s on s.id = g.section_id
    where s.blueprint_id = v_exam.blueprint_id and g.active
  ) then
    return 0;
  end if;
  if exists (
    select 1 from public.exam_blueprint_sections s
    where s.blueprint_id = v_exam.blueprint_id and exists (select 1 from public.exam_blueprint_groups g where g.section_id = s.id and g.active)
      and not public.fc_exams_check_template_ranges(s.id)
  ) then
    raise exception 'the template groups of this frame do not cover its questions in order' using errcode = '23514';
  end if;
  -- Applying twice changes nothing; an exam that already has groups of its own is not mixed with the template.
  if exists (
    select 1 from public.exam_items i join public.question_groups g on g.id = i.group_id where i.exam_id = p_exam and g.template_group_id is not null
  ) then
    return 0;
  end if;
  if exists (select 1 from public.exam_items where exam_id = p_exam) then
    raise exception 'the exam already has groups of its own' using errcode = '23514';
  end if;
  -- Groups first (none is linked yet, so the layout lock does not bite), then the links, then the blank questions the template counts.
  for v_template in
    select g.* from public.exam_blueprint_groups g join public.exam_blueprint_sections s on s.id = g.section_id
    where s.blueprint_id = v_exam.blueprint_id and g.active order by s.position, g.position
  loop
    v_group := public.fc_exams_save_group(p_exam, null, jsonb_build_object(
      'instruction', v_template.instruction, 'option_kind', v_template.option_kind,
      'option_columns', v_template.option_columns, 'prompt_mode', v_template.prompt_mode));
    v_groups := v_groups || v_group;
    v_templates := v_templates || v_template.id;
  end loop;
  update public.question_groups g set template_group_id = x.template_id
  from unnest(v_groups, v_templates) as x(group_id, template_id)
  where g.id = x.group_id;
  for i in 1..cardinality(v_groups) loop
    select question_count into v_count from public.exam_blueprint_groups where id = v_templates[i];
    perform public.fc_exams_add_blank_questions(p_exam, v_groups[i], v_count, 4);
  end loop;
  return cardinality(v_groups);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_apply_group_templates(p_exam uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_apply_group_templates(p_exam uuid) TO authenticated;

comment on function public.fc_exams_apply_group_templates(p_exam uuid) is '
domain: exams
primary_entity: group_template
purpose: Make the groups of a new exam from the template groups of its frame, each with its blank questions
reads: exams, exam_blueprint_groups, exam_blueprint_sections, exam_items
writes: question_groups, questions, question_options, exam_items
access: authenticated
sync_impact: none
';
