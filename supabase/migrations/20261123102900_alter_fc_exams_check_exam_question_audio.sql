-- fc_exams_check_exam: in an exam that brings a file per question, publishing asks for each question's audio (question_audio_missing) instead of each group's.
-- Rollback: restore the previous body (20261123101800_alter_fc_exams_check_exam_template_content.sql).

CREATE OR REPLACE FUNCTION public.fc_exams_check_exam(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_base jsonb := public.fc_exams_check_base(p_id);
  v_issues jsonb;
begin
  v_issues := coalesce((
    select jsonb_agg(i order by n) from jsonb_array_elements(v_base -> 'issues') with ordinality as x(i, n)
    where i ->> 'code' <> 'question_not_approved'
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'answer_missing', 'position', i.position, 'number', public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.questions q on q.group_id = i.group_id
    where i.exam_id = p_id and q.status <> 'retired'
      and not exists (select 1 from public.question_answer_keys k where k.question_id = q.id)
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'option_missing', 'position', i.position, 'number', public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.questions q on q.group_id = i.group_id
    where i.exam_id = p_id and q.status <> 'retired' and q.type = 'mcq'
      and exists (select 1 from public.question_options o where o.question_id = q.id and btrim(o.body) = '' and o.media_id is null)
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'option_image_missing', 'position', i.position, 'number', public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id join public.questions q on q.group_id = g.id
    where i.exam_id = p_id and q.status <> 'retired' and q.type = 'mcq' and g.option_kind <> 'text'
      and exists (select 1 from public.question_options o where o.question_id = q.id and o.media_id is null)
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'audio_missing', 'position', i.position) order by i.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id
    where i.exam_id = p_id and g.skill = 'listening' and g.media_id is null
      and (select audio_mode from public.exams where id = p_id) is distinct from 'per_question'
  ), '[]'::jsonb);
  -- A file per question: every question of a listening group needs its audio.
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'question_audio_missing', 'position', i.position, 'number', public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id join public.questions q on q.group_id = g.id
    where i.exam_id = p_id and q.status <> 'retired' and g.skill = 'listening' and q.media_id is null
      and (select audio_mode from public.exams where id = p_id) = 'per_question'
  ), '[]'::jsonb);
  -- Groups made from a template: what the template asks of the group must be there before publishing (the step flow only asks it as the author goes on).
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'prompt_missing', 'position', i.position, 'number', public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id
      join public.exam_blueprint_groups tg on tg.id = g.template_group_id join public.questions q on q.group_id = g.id
    where i.exam_id = p_id and q.status <> 'retired' and tg.question_content = 'text' and g.prompt_mode = 'shown' and btrim(q.prompt) = ''
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'question_image_missing', 'position', i.position, 'number', public.fc_exams_get_question_number(p_id, q.id))
      order by i.position, q.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id
      join public.exam_blueprint_groups tg on tg.id = g.template_group_id join public.questions q on q.group_id = g.id
    where i.exam_id = p_id and q.status <> 'retired' and tg.question_content = 'image' and q.media_id is null
  ), '[]'::jsonb);
  v_issues := v_issues || coalesce((
    select jsonb_agg(jsonb_build_object('code', 'passage_missing', 'position', i.position) order by i.position)
    from public.exam_items i join public.question_groups g on g.id = i.group_id join public.exam_blueprint_groups tg on tg.id = g.template_group_id
    where i.exam_id = p_id and (tg.has_passage_image and g.media_id is null or tg.has_passage and not tg.has_passage_image and btrim(g.body) = '')
  ), '[]'::jsonb);
  return v_base || jsonb_build_object('ready', jsonb_array_length(v_issues) = 0, 'issues', v_issues);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_exam(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_exam(p_id uuid) is '
domain: exams
primary_entity: exam
purpose: Check exam
reads: exam_items, questions, question_answer_keys, question_options, question_groups
writes: none
access: internal
sync_impact: none
';
