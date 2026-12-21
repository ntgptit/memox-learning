-- Post-fix adversarial audit patches:
-- 1. Default has_transcript = (skill = 'listening') for brand-new section template groups; remove unused v_style.
-- 2. Reject retired frames and mask has_passage_image by has_passage in fc_exams_save_group_template_as_new.
-- 3. Restrict overdue-attempt sweeps in fc_exams_get_my_attempt and fc_exams_get_my_result to trial attempts only.
-- 4. Remove rolled-back grade call before raising in fc_exams_discard_attempt.
-- Safe to re-run (CREATE OR REPLACE FUNCTION).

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
  v_position integer := 0;
  v_next integer := 1;
  v_label text;
  v_count integer;
  v_passage boolean;
  v_content text;
  v_together boolean;
  v_used boolean;
  v_active uuid[];
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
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
        'question_content', g.question_content, 'instruction', g.instruction, 'show_together', g.show_together) order by g.position)
      from public.exam_blueprint_groups g where g.section_id = p_section and g.active)
    = (select jsonb_agg(jsonb_build_object('id', x.item ->> 'id', 'label', btrim(x.item ->> 'label'), 'question_count', (x.item ->> 'question_count')::integer,
        'has_passage', (x.item ->> 'has_passage')::boolean, 'question_content', x.item ->> 'question_content',
        'instruction', coalesce(x.item ->> 'instruction', (select g.instruction from public.exam_blueprint_groups g where g.id::text = x.item ->> 'id')),
        'show_together', coalesce((x.item ->> 'show_together')::boolean, (select g.show_together from public.exam_blueprint_groups g where g.id::text = x.item ->> 'id'), false)) order by x.n)
      from jsonb_array_elements(p_groups) with ordinality as x(item, n)) then
    return jsonb_array_length(p_groups);
  end if;
  v_before := (select jsonb_agg(jsonb_build_object('label', label, 'first_question', first_question, 'question_count', question_count) order by position)
    from public.exam_blueprint_groups where section_id = p_section and active);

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
    v_together := coalesce((v_item ->> 'show_together')::boolean, v_old.show_together, false);
    v_used := v_old.id is not null and exists (select 1 from public.question_groups q where q.template_group_id = v_old.id);
    if v_old.id is not null and not (v_used and (v_count, v_passage, v_content, v_together) is distinct from (v_old.question_count, v_old.has_passage, v_old.question_content, v_old.show_together)) then
      -- No exam uses it, or only its place, name or lead-in change (those were editable on a used template before, Q16).
      update public.exam_blueprint_groups set active = true, position = v_position, first_question = v_next, label = v_label,
        instruction = coalesce(v_item ->> 'instruction', v_old.instruction), question_count = v_count, has_passage = v_passage,
        has_passage_image = v_old.has_passage_image and v_passage, question_content = v_content,
        question_contents = case when v_count = v_old.question_count then v_old.question_contents end,
        show_together = v_together
      where id = v_old.id;
    else
      -- A used group whose count or flags change becomes a new template with another name (Q26); a group with no id is new.
      if v_old.id is not null and lower(v_label) = lower(v_old.label) then
        raise exception 'the changed template group "%" needs a new name: exams already use the old one', v_old.label using errcode = '23514';
      end if;
      insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_example, has_passage,
        has_passage_image, has_transcript, question_content, question_contents, option_kind, option_columns, prompt_mode, show_together)
      values (p_section, v_position, v_label, v_next, v_count, coalesce(v_item ->> 'instruction', v_old.instruction, ''),
        case when v_old.id is not null then v_old.has_example else false end,
        v_passage,
        case when v_old.id is not null then v_old.has_passage_image and v_passage else false end,
        case when v_old.id is not null then v_old.has_transcript else (v_section.skill = 'listening') end,
        v_content,
        case when v_old.id is not null and v_count = v_old.question_count then v_old.question_contents end,
        case when v_old.id is not null then v_old.option_kind else 'text' end,
        case when v_old.id is not null then v_old.option_columns else 1 end,
        case when v_old.id is not null then v_old.prompt_mode else 'shown' end,
        v_together);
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

CREATE OR REPLACE FUNCTION public.fc_exams_save_group_template_as_new(p_id uuid, p_group jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old public.exam_blueprint_groups;
  v_status text;
  v_label text := btrim(coalesce(p_group ->> 'label', ''));
  v_passage boolean;
  v_id uuid;
begin
  perform public.fc_accounts_assert_permission('exams.templates.manage');
  select * into v_old from public.exam_blueprint_groups where id = p_id and active for update;
  if not found then
    raise exception 'unknown or inactive template group' using errcode = '23503';
  end if;
  select b.status into v_status
  from public.exam_blueprint_sections s
  join public.exam_blueprints b on b.id = s.blueprint_id
  where s.id = v_old.section_id
  for update of b;
  if v_status = 'retired' then
    raise exception 'the template groups of a retired frame are not edited' using errcode = '23514';
  end if;
  -- A new template needs its own name: the old one keeps the name the exams made from it show.
  if lower(v_label) = lower(v_old.label) or exists (
    select 1 from public.exam_blueprint_groups where section_id = v_old.section_id and active and id <> p_id and lower(label) = lower(v_label)
  ) then
    raise exception 'a template group needs a name no active group of its section has' using errcode = '23514';
  end if;
  v_passage := coalesce((p_group ->> 'has_passage')::boolean, v_old.has_passage);
  update public.exam_blueprint_groups set active = false where id = p_id;
  insert into public.exam_blueprint_groups (
    section_id, position, label, first_question, question_count, instruction, has_example, has_passage, has_passage_image, has_transcript,
    question_content, question_contents, option_kind, option_columns, prompt_mode, show_together)
  values (
    v_old.section_id, v_old.position, v_label,
    coalesce((p_group ->> 'first_question')::integer, v_old.first_question), coalesce((p_group ->> 'question_count')::integer, v_old.question_count),
    coalesce(p_group ->> 'instruction', v_old.instruction), coalesce((p_group ->> 'has_example')::boolean, v_old.has_example),
    v_passage, coalesce((p_group ->> 'has_passage_image')::boolean, v_old.has_passage_image) and v_passage,
    coalesce((p_group ->> 'has_transcript')::boolean, v_old.has_transcript), coalesce(p_group ->> 'question_content', v_old.question_content),
    case when coalesce((p_group ->> 'question_count')::integer, v_old.question_count) = v_old.question_count then v_old.question_contents end,
    coalesce(p_group ->> 'option_kind', v_old.option_kind), coalesce((p_group ->> 'option_columns')::smallint, v_old.option_columns),
    coalesce(p_group ->> 'prompt_mode', v_old.prompt_mode), coalesce((p_group ->> 'show_together')::boolean, v_old.show_together))
  returning id into v_id;
  -- The groups of a section have to keep covering its questions in order, or no new exam on this frame could make its groups: a change that breaks it is refused whole.
  if not public.fc_exams_check_template_ranges(v_old.section_id) then
    raise exception 'the template groups of this section would no longer cover its questions in order' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('exam.group_template_saved_as_new', 'exam_blueprint_group', v_id::text);
  return v_id;
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_get_my_attempt(p_attempt uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_overdue_id uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  for v_overdue_id in
    select a.id from public.exam_attempts a
    where a.user_id = (select auth.uid()) and a.trial and a.status = 'in_progress' and a.mode = 'mock'
      and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_overdue_id, 'expired');
  end loop;
  return public.fc_exams_get_attempt_payload(public.fc_exams_get_own_attempt(p_attempt));
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_get_my_result(p_attempt uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
  v_overdue_id uuid;
begin
  perform public.fc_accounts_assert_signed_in();
  for v_overdue_id in
    select a.id from public.exam_attempts a
    where a.user_id = (select auth.uid()) and a.trial and a.status = 'in_progress' and a.mode = 'mock'
      and a.deadline_at + public.fc_exams_get_grace() < now()
  loop
    perform public.fc_exams_grade_exam_attempt(v_overdue_id, 'expired');
  end loop;
  v_attempt := public.fc_exams_get_own_attempt(p_attempt);
  if v_attempt.status = 'in_progress' then
    raise exception 'the attempt is not closed yet' using errcode = '23514';
  end if;
  return (
    select jsonb_build_object(
      'attempt', public.fc_exams_get_attempt_json(v_attempt, v.exam_id),
      'exam', v.snapshot -> 'exam',
      'format', v.snapshot -> 'format',
      'version', v.version,
      'is_current_version', v.unpublished_at is null,
      'blueprint_version', v.snapshot -> 'blueprint' -> 'version',
      'scale_version', (select s.version from public.exam_scoring_scales s where s.id = v.scale_id),
      'bands', coalesce((
        select jsonb_agg(jsonb_build_object('level', b.level, 'min_total', b.min_total) order by b.level)
        from public.exam_scoring_bands b
        where b.scale_id = v.scale_id
      ), '[]'::jsonb),
      'result', jsonb_build_object(
        'total_score', r.total_score, 'max_score', r.max_score, 'correct_count', r.correct_count, 'answered_count', r.answered_count,
        'question_count', r.question_count, 'level', r.level, 'duration_ms', r.duration_ms, 'graded_at', r.graded_at, 'sections', r.section_scores
      ),
      'questions', (
        select coalesce(jsonb_agg(d.item || jsonb_build_object(
          'right_answer', k.keys -> (d.item ->> 'ref') -> 'correct', 'explanation', k.keys -> (d.item ->> 'ref') -> 'explanation'
        ) order by d.ordinality), '[]'::jsonb)
        from jsonb_array_elements(r.detail) with ordinality as d(item, ordinality)
      ),
      'transcripts', coalesce((
        select jsonb_object_agg(t.key, t.value)
        from public.exam_version_transcripts x, jsonb_each_text(x.transcripts) as t
        where x.version_id = v.id
          and exists (select 1 from public.exam_version_index q where q.version_id = v.id and q.group_ref = t.key and (v_attempt.skill is null or q.skill = v_attempt.skill))
      ), '{}'::jsonb),
      'groups', public.fc_exams_list_scope_groups(v.snapshot, v_attempt.skill),
      'marks', public.fc_exams_get_marks_json(v.id)
    )
    from public.exam_versions v
    join public.exam_version_keys k on k.version_id = v.id
    join public.exam_results r on r.attempt_id = v_attempt.id
    where v.id = v_attempt.version_id
  );
end;
$$;

CREATE OR REPLACE FUNCTION public.fc_exams_discard_attempt(p_attempt uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
begin
  perform public.fc_accounts_assert_signed_in();
  v_attempt := public.fc_exams_get_own_attempt(p_attempt);
  if v_attempt.trial and v_attempt.status = 'in_progress' and v_attempt.mode = 'mock'
     and v_attempt.deadline_at + public.fc_exams_get_grace() < now() then
    raise exception 'a closed attempt is kept' using errcode = '23514';
  end if;
  if v_attempt.status <> 'in_progress' then
    raise exception 'a closed attempt is kept' using errcode = '23514';
  end if;
  if v_attempt.assignment_status = 'counted' then
    raise exception 'a counted assignment attempt is kept' using errcode = '23514';
  end if;
  delete from public.exam_attempts where id = p_attempt;
end;
$$;
