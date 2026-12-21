-- Admin changes the structure of a template group by saving a new template (another name); exams already made keep pointing at the old one. The ranges of the section are checked when an exam applies its templates (fc_exams_check_template_ranges). Rollback: drop function.

CREATE OR REPLACE FUNCTION public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_blueprint_groups;
  v_label text := btrim(coalesce(p_group ->> 'label', ''));
  v_id uuid;
begin
  perform public.fc_accounts_assert_admin_role();
  select * into v_old from public.exam_blueprint_groups where id = p_id and active for update;
  if not found then
    raise exception 'unknown or inactive template group' using errcode = '23503';
  end if;
  -- A new template needs its own name: the old one keeps the name the exams made from it show.
  if lower(v_label) = lower(v_old.label) or exists (
    select 1 from public.exam_blueprint_groups where section_id = v_old.section_id and active and id <> p_id and lower(label) = lower(v_label)
  ) then
    raise exception 'a template group needs a name no active group of its section has' using errcode = '23514';
  end if;
  update public.exam_blueprint_groups set active = false where id = p_id;
  insert into public.exam_blueprint_groups (
    section_id, position, label, first_question, question_count, instruction, has_example, has_passage, has_passage_image, has_transcript,
    question_content, option_kind, option_columns, prompt_mode)
  values (
    v_old.section_id, v_old.position, v_label,
    coalesce((p_group ->> 'first_question')::integer, v_old.first_question), coalesce((p_group ->> 'question_count')::integer, v_old.question_count),
    coalesce(p_group ->> 'instruction', v_old.instruction), coalesce((p_group ->> 'has_example')::boolean, v_old.has_example),
    coalesce((p_group ->> 'has_passage')::boolean, v_old.has_passage), coalesce((p_group ->> 'has_passage_image')::boolean, v_old.has_passage_image),
    coalesce((p_group ->> 'has_transcript')::boolean, v_old.has_transcript), coalesce(p_group ->> 'question_content', v_old.question_content),
    coalesce(p_group ->> 'option_kind', v_old.option_kind), coalesce((p_group ->> 'option_columns')::smallint, v_old.option_columns),
    coalesce(p_group ->> 'prompt_mode', v_old.prompt_mode))
  returning id into v_id;
  perform public.fc_admin_write_audit('exam.group_template_saved_as_new', 'exam_blueprint_group', v_id::text);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) TO authenticated;

comment on function public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) is '
domain: exams
primary_entity: group_template
purpose: Save a changed structure (flags, count, range) of a template group as a NEW template with another name; the old one stops being offered to new exams (admin)
reads: exam_blueprint_groups
writes: exam_blueprint_groups
access: admin
sync_impact: none
';
