-- fc_exams_save_question_base: in an exam that brings a file per question the question's own file is audio. Rollback: restore the previous body
-- (20261123101300_alter_fc_exams_delete_question_base_template_lock.sql is not it; the previous body is in 20261123101200_alter_fc_exams_save_question_base_template_count.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_save_question_base(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_id;
  v_skill text;
  v_type text := coalesce(p_question ->> 'type', 'mcq');
  v_options jsonb := coalesce(nullif(p_question -> 'options', 'null'::jsonb), '[]'::jsonb);
  v_count integer;
  v_correct jsonb;
  v_points integer := (p_question ->> 'points')::integer;
  v_section public.exam_blueprint_sections;
  v_option record;
begin
  perform public.fc_exams_assert_exam_authoring(p_exam);
  perform public.fc_exams_assert_exam_group(p_exam, p_group);
  v_section := public.fc_exams_get_section(p_exam);
  v_skill := v_section.skill;
  if jsonb_typeof(v_options) <> 'array' then
    raise exception 'options are a list' using errcode = '23514';
  end if;
  v_count := jsonb_array_length(v_options);
  if v_type = 'mcq' then
    if v_count < 2 or v_count > 8 then
      raise exception 'a multiple choice question needs 2 to 8 options' using errcode = '23514';
    end if;
    v_correct := nullif(p_question -> 'correct', 'null'::jsonb);
    if v_correct is not null and (
      jsonb_typeof(v_correct) <> 'number' or (v_correct #>> '{}')::numeric % 1 <> 0 or (v_correct #>> '{}')::numeric not between 1 and v_count
    ) then
      raise exception 'the right answer must be the position of one option' using errcode = '23514';
    end if;
  elsif v_type = 'fill' then
    if v_count <> 0 then
      raise exception 'a fill question has no options' using errcode = '23514';
    end if;
    v_correct := nullif(nullif(p_question -> 'accepted', 'null'::jsonb), '[]'::jsonb);
    if v_correct is not null and (
      jsonb_typeof(v_correct) <> 'array' or jsonb_array_length(v_correct) > 10
      or exists (select 1 from jsonb_array_elements(v_correct) a where jsonb_typeof(a) <> 'string' or btrim(a #>> '{}') = '')
    ) then
      raise exception 'a fill question takes 1 to 10 accepted answers' using errcode = '23514';
    end if;
  else
    raise exception 'unknown question type' using errcode = '23514';
  end if;
  -- A question's own file is a picture, or its audio when the exam brings a file per question.
  perform public.fc_exams_assert_exam_media(
    p_exam, nullif(p_question ->> 'media_id', '')::uuid,
    case when (select audio_mode from public.exams where id = p_exam) = 'per_question' then 'audio' else 'image' end);
  for v_option in select nullif(o ->> 'media_id', '')::uuid as media_id from jsonb_array_elements(v_options) o loop
    perform public.fc_exams_assert_exam_media(p_exam, v_option.media_id, 'image');
  end loop;

  if p_id is null then
    if exists (
      select 1 from public.question_groups g join public.exam_blueprint_groups tg on tg.id = g.template_group_id
      where g.id = p_group and (select count(*) from public.questions q where q.group_id = p_group and q.status <> 'retired') >= tg.question_count
    ) then
      raise exception 'the group has all the questions of its template' using errcode = '23514';
    end if;
    insert into public.questions (group_id, position, skill, type, prompt, media_id, points, status, stem_boxes, created_by)
    values (p_group, coalesce((select max(position) from public.questions where group_id = p_group), 0) + 1, v_skill, v_type,
            btrim(coalesce(p_question ->> 'prompt', '')), nullif(p_question ->> 'media_id', '')::uuid, coalesce(v_points, 1), 'approved',
            coalesce((select array_agg(b) from jsonb_array_elements_text(coalesce(nullif(p_question -> 'stem_boxes', 'null'::jsonb), '[]'::jsonb)) b), '{}'),
            (select auth.uid()))
    returning id into v_id;
    -- New questions go after the live ones, before any retired one.
    perform public.fc_exams_renumber_questions(p_group);
  else
    if not exists (select 1 from public.questions where id = p_id and group_id = p_group and status <> 'retired') then
      raise exception 'the question is not in this group' using errcode = '42501';
    end if;
    update public.questions
    set type = v_type, prompt = btrim(coalesce(p_question ->> 'prompt', '')), media_id = nullif(p_question ->> 'media_id', '')::uuid,
        points = coalesce(v_points, points), status = 'approved',
        stem_boxes = coalesce((select array_agg(b) from jsonb_array_elements_text(coalesce(nullif(p_question -> 'stem_boxes', 'null'::jsonb), '[]'::jsonb)) b), '{}'),
        updated_at = now()
    where id = p_id;
  end if;
  if v_points is null then
    update public.questions
    set points = v_section.points[least(public.fc_exams_get_question_number(p_exam, v_id), cardinality(v_section.points))]
    where id = v_id and v_section.points is not null;
  end if;

  delete from public.question_options where question_id = v_id;
  insert into public.question_options (question_id, position, body, media_id)
  select v_id, o.n::integer, btrim(coalesce(o.item ->> 'body', '')), nullif(o.item ->> 'media_id', '')::uuid
  from jsonb_array_elements(v_options) with ordinality as o(item, n);
  if v_correct is null then
    delete from public.question_answer_keys where question_id = v_id;
  else
    insert into public.question_answer_keys (question_id, correct, explanation)
    values (v_id, v_correct, btrim(coalesce(p_question ->> 'explanation', '')))
    on conflict (question_id) do update set correct = excluded.correct, explanation = excluded.explanation;
  end if;
  delete from public.question_tags where question_id = v_id;
  insert into public.question_tags (question_id, tag_id)
  select v_id, t::uuid from jsonb_array_elements_text(coalesce(nullif(p_question -> 'tag_ids', 'null'::jsonb), '[]'::jsonb)) t
  on conflict do nothing;
  perform public.fc_exams_write_exam_audit(p_exam, 'exam.question_saved', 'question', v_id);
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_save_question_base(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_save_question_base(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) is '
domain: exams
primary_entity: question_base
purpose: Save question base
reads: questions, question_options, question_answer_keys, question_tags
writes: questions, question_options, question_answer_keys, question_tags
access: internal
sync_impact: none
';
