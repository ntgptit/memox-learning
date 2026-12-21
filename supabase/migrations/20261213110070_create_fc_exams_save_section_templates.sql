-- Admin saves the structure of the template groups of one section at once (Q19b, Q26; P4 design §6.3). Rollback: drop function public.fc_exams_save_section_templates(uuid, jsonb).

CREATE OR REPLACE FUNCTION public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_section public.exam_blueprint_sections;
  v_status text;
  v_before jsonb;
  v_item jsonb;
  v_old public.exam_blueprint_groups;
  v_style public.exam_blueprint_groups;
  v_position integer := 0;
  v_next integer := 1;
  v_label text;
  v_count integer;
  v_passage boolean;
  v_content text;
  v_used boolean;
  v_active uuid[];
begin
  perform public.fc_accounts_assert_admin_role();
  select * into v_section from public.exam_blueprint_sections where id = p_section;
  if not found then
    raise exception 'unknown section' using errcode = '23503';
  end if;
  select status into v_status from public.exam_blueprints where id = v_section.blueprint_id for update;
  if v_status = 'retired' then
    raise exception 'the template groups of a retired frame are not edited' using errcode = '23514';
  end if;

  if jsonb_typeof(p_groups) is distinct from 'array' or jsonb_array_length(p_groups) = 0 then
    raise exception 'the groups are a list of one group or more' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_groups) x
    where case when jsonb_typeof(x) = 'object' and jsonb_typeof(x -> 'label') = 'string' and jsonb_typeof(x -> 'question_count') = 'number'
        and (x ->> 'question_count') ~ '^\d{1,3}$' and jsonb_typeof(x -> 'has_passage') = 'boolean' and coalesce(x ->> 'question_content', '') in ('text', 'image')
        and coalesce(jsonb_typeof(x -> 'instruction'), 'null') in ('null', 'string') and coalesce(jsonb_typeof(x -> 'id'), 'null') in ('null', 'string')
      then char_length(btrim(x ->> 'label')) not between 1 and 40 or (x ->> 'question_count')::integer not between 1 and 100
        or char_length(coalesce(x ->> 'instruction', '')) > 500
      else true end
  ) then
    raise exception 'each group has a label of 1-40 characters, 1-100 questions, a passage flag and text or image questions' using errcode = '22023';
  end if;
  if (select count(distinct lower(btrim(x ->> 'label'))) from jsonb_array_elements(p_groups) x) <> jsonb_array_length(p_groups)
    or (select count(x ->> 'id') - count(distinct x ->> 'id') from jsonb_array_elements(p_groups) x) <> 0
    or exists (
      select 1 from jsonb_array_elements(p_groups) x
      where x ->> 'id' is not null and not exists (
        select 1 from public.exam_blueprint_groups g where g.id::text = x ->> 'id' and g.section_id = p_section and g.active)
    ) then
    raise exception 'the labels differ, and each group named is an active group of this section, once' using errcode = '22023';
  end if;
  if (select sum((x ->> 'question_count')::integer) from jsonb_array_elements(p_groups) x) <> v_section.question_count then
    raise exception 'the groups must add up to the % questions of the section', v_section.question_count using errcode = '23514';
  end if;

  perform 1 from public.exam_blueprint_groups where section_id = p_section and active for update;
  -- The same groups saved again change nothing and write no history.
  if (select jsonb_agg(jsonb_build_object('id', g.id::text, 'label', g.label, 'question_count', g.question_count, 'has_passage', g.has_passage,
        'question_content', g.question_content, 'instruction', g.instruction) order by g.position)
      from public.exam_blueprint_groups g where g.section_id = p_section and g.active)
    = (select jsonb_agg(jsonb_build_object('id', x.item ->> 'id', 'label', btrim(x.item ->> 'label'), 'question_count', (x.item ->> 'question_count')::integer,
        'has_passage', (x.item ->> 'has_passage')::boolean, 'question_content', x.item ->> 'question_content',
        'instruction', coalesce(x.item ->> 'instruction', (select g.instruction from public.exam_blueprint_groups g where g.id::text = x.item ->> 'id'))) order by x.n)
      from jsonb_array_elements(p_groups) with ordinality as x(item, n)) then
    return jsonb_array_length(p_groups);
  end if;
  v_before := (select jsonb_agg(jsonb_build_object('label', label, 'first_question', first_question, 'question_count', question_count) order by position)
    from public.exam_blueprint_groups where section_id = p_section and active);
  select * into v_style from public.exam_blueprint_groups where section_id = p_section and active order by position limit 1;

  v_active := array(select id from public.exam_blueprint_groups where section_id = p_section and active);
  -- Every active group steps aside first, so the one-active-group-per-position index does not stand in the way of the new order.
  update public.exam_blueprint_groups set active = false where id = any(v_active);
  -- A group left out goes when no exam uses it, and stays out of use when one does (its exams keep reading it).
  delete from public.exam_blueprint_groups g
  where g.id = any(v_active)
    and g.id::text not in (select x ->> 'id' from jsonb_array_elements(p_groups) x where x ->> 'id' is not null)
    and not exists (select 1 from public.question_groups q where q.template_group_id = g.id);

  for v_item in select x from jsonb_array_elements(p_groups) x loop
    v_position := v_position + 1;
    v_label := btrim(v_item ->> 'label');
    v_count := (v_item ->> 'question_count')::integer;
    v_passage := (v_item ->> 'has_passage')::boolean;
    v_content := v_item ->> 'question_content';
    v_old := null;
    if v_item ->> 'id' is not null then
      select * into v_old from public.exam_blueprint_groups where id = (v_item ->> 'id')::uuid;
    end if;
    v_used := v_old.id is not null and exists (select 1 from public.question_groups q where q.template_group_id = v_old.id);
    if v_old.id is not null and not (v_used and (v_count, v_passage, v_content) is distinct from (v_old.question_count, v_old.has_passage, v_old.question_content)) then
      -- No exam uses it, or only its place, name or lead-in change (those were editable on a used template before, Q16).
      update public.exam_blueprint_groups set active = true, position = v_position, first_question = v_next, label = v_label,
        instruction = coalesce(v_item ->> 'instruction', v_old.instruction), question_count = v_count, has_passage = v_passage,
        has_passage_image = v_old.has_passage_image and v_passage, question_content = v_content,
        question_contents = case when v_count = v_old.question_count then v_old.question_contents end
      where id = v_old.id;
      v_style := v_old;
    else
      -- A used group whose count or flags change becomes a new template with another name (Q26); a group with no id is new.
      if v_old.id is not null and lower(v_label) = lower(v_old.label) then
        raise exception 'the changed template group "%" needs a new name: exams already use the old one', v_old.label using errcode = '23514';
      end if;
      if v_old.id is not null then
        v_style := v_old;
      end if;
      insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_passage,
        has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode)
      values (p_section, v_position, v_label, v_next, v_count, coalesce(v_item ->> 'instruction', v_old.instruction, ''), coalesce(v_style.has_example, false), v_passage,
        coalesce(v_style.has_passage_image, false) and v_passage, coalesce(v_style.has_transcript, false), v_content,
        case when v_count = v_old.question_count then v_old.question_contents end,
        coalesce(v_style.option_kind, 'text'), coalesce(v_style.option_columns, 1), coalesce(v_style.prompt_mode, 'shown'));
    end if;
    v_next := v_next + v_count;
  end loop;

  if not public.fc_exams_check_template_ranges(p_section) then
    raise exception 'the template groups of this section would no longer cover its questions in order' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('exam.section_templates_saved', 'exam_blueprint_section', p_section::text, jsonb_build_object('groups', v_before),
    jsonb_build_object('groups', (select jsonb_agg(jsonb_build_object('label', label, 'first_question', first_question, 'question_count', question_count) order by position)
      from public.exam_blueprint_groups where section_id = p_section and active)));
  return v_position;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) TO authenticated;

comment on function public.fc_exams_save_section_templates(p_section uuid, p_groups jsonb) is '
domain: exams
primary_entity: group_template
purpose: Admin saves the order, labels, counts and flags of the template groups of one section at once; ranges follow the order, a used group that changes count or flags becomes a new named template (Q19b, Q26)
reads: exam_blueprint_sections, exam_blueprints, exam_blueprint_groups, question_groups
writes: exam_blueprint_groups, admin_audit_logs
access: authenticated
sync_impact: none
';
