-- Admin edits the label and the lead-in (※) of a template group in place; structure (flags, count, range) is changed by saving a new template instead. Rollback: drop function.

CREATE OR REPLACE FUNCTION public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_template public.exam_blueprint_groups;
  v_label text := btrim(coalesce(p_label, ''));
  v_instruction text := coalesce(p_instruction, '');
  v_changed integer := 0;
begin
  perform public.fc_accounts_assert_admin_role();
  select * into v_template from public.exam_blueprint_groups where id = p_id and active for update;
  if not found then
    raise exception 'unknown or inactive template group' using errcode = '23503';
  end if;
  if char_length(v_label) not between 1 and 40 or char_length(v_instruction) > 500 then
    raise exception 'label or lead-in out of range' using errcode = '23514';
  end if;
  update public.exam_blueprint_groups set label = v_label, instruction = v_instruction where id = p_id;
  -- The lead-in follows only the groups not written yet, in exams still being authored; a group that has questions written keeps the one it was made with.
  update public.question_groups g set instruction = v_instruction, updated_at = now()
  where g.template_group_id = p_id and g.instruction is distinct from v_instruction
    and exists (select 1 from public.exam_items i join public.exams e on e.id = i.exam_id where i.group_id = g.id and e.status = 'draft')
    and not exists (
      select 1 from public.questions q
      where q.group_id = g.id and q.status <> 'retired'
        and (btrim(q.prompt) <> '' or q.media_id is not null
          or exists (select 1 from public.question_answer_keys k where k.question_id = q.id)
          or exists (select 1 from public.question_options o where o.question_id = q.id and (btrim(o.body) <> '' or o.media_id is not null))));
  get diagnostics v_changed = row_count;
  perform public.fc_admin_write_audit('exam.group_template_text_updated', 'exam_blueprint_group', p_id::text);
  return v_changed;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) TO authenticated;

comment on function public.fc_exams_update_group_template_text(p_id uuid, p_label text, p_instruction text) is '
domain: exams
primary_entity: group_template
purpose: Change the label and the lead-in of a template group in place (admin); returns how many unwritten exam groups took the new lead-in
reads: exam_blueprint_groups, question_groups, exam_items, exams, questions
writes: exam_blueprint_groups, question_groups
access: admin
sync_impact: none
';
