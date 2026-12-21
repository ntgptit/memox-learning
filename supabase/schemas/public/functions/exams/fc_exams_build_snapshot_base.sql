CREATE OR REPLACE FUNCTION public.fc_exams_build_snapshot_base(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_blueprint public.exam_blueprints;
  v_format public.exam_formats;
  v_item record;
  v_question record;
  v_groups jsonb := '[]'::jsonb;
  v_questions jsonb;
  v_keys jsonb := '{}'::jsonb;
  v_question_ids uuid[] := '{}';
  v_media_ids uuid[] := '{}';
  v_group_number integer := 0;
  v_question_number integer := 0;
  v_ref text;
begin
  select * into v_exam from public.exams where id = p_id;
  if not found then
    raise exception 'unknown exam' using errcode = '22023';
  end if;
  select * into v_blueprint from public.exam_blueprints where id = v_exam.blueprint_id;
  select * into v_format from public.exam_formats where id = v_blueprint.format_id;

  for v_item in
    select i.position, g.id, g.skill, g.kind, g.body, g.media_id, g.audio_start_ms
    from public.exam_items i join public.question_groups g on g.id = i.group_id
    where i.exam_id = p_id
    order by i.position
  loop
    v_group_number := v_group_number + 1;
    v_questions := '[]'::jsonb;
    for v_question in
      select q.id, q.type, q.prompt, q.media_id, q.points, k.correct, k.explanation
      from public.questions q left join public.question_answer_keys k on k.question_id = q.id
      where q.group_id = v_item.id and q.status <> 'retired'
      order by q.position
    loop
      v_question_number := v_question_number + 1;
      v_ref := 'q' || v_question_number;
      v_questions := v_questions || jsonb_build_object(
        'ref', v_ref,
        'type', v_question.type,
        'prompt', v_question.prompt,
        'media', public.fc_exams_get_media_json(v_question.media_id),
        'points', v_question.points,
        'options', coalesce((
          select jsonb_agg(jsonb_build_object('position', o.position, 'body', o.body, 'media', public.fc_exams_get_media_json(o.media_id)) order by o.position)
          from public.question_options o where o.question_id = v_question.id
        ), '[]'::jsonb)
      );
      v_keys := v_keys || jsonb_build_object(v_ref, jsonb_build_object(
        'question_id', v_question.id, 'type', v_question.type, 'correct', v_question.correct,
        'points', v_question.points, 'explanation', coalesce(v_question.explanation, '')
      ));
      v_question_ids := v_question_ids || v_question.id;
      v_media_ids := v_media_ids || v_question.media_id || array(select o.media_id from public.question_options o where o.question_id = v_question.id and o.media_id is not null);
    end loop;
    v_groups := v_groups || (jsonb_build_object(
      'ref', 'g' || v_group_number,
      'position', v_item.position,
      'skill', v_item.skill,
      'kind', v_item.kind,
      'body', v_item.body,
      'media', public.fc_exams_get_media_json(v_item.media_id),
      'questions', v_questions
    ) || case when v_item.audio_start_ms is null then '{}'::jsonb else jsonb_build_object('audio_start_ms', v_item.audio_start_ms) end);
    v_media_ids := v_media_ids || v_item.media_id;
  end loop;

  return jsonb_build_object(
    'snapshot', jsonb_build_object(
      'exam', jsonb_build_object('code', v_exam.code, 'title', v_exam.title, 'audio_mode', v_exam.audio_mode, 'kind', v_exam.kind),
      'format', jsonb_build_object('code', v_format.code, 'delivery', v_format.delivery, 'name', v_format.name),
      'blueprint', jsonb_build_object('id', v_blueprint.id, 'version', v_blueprint.version),
      'sections', coalesce((
        select jsonb_agg(jsonb_build_object('skill', s.skill, 'position', s.position, 'question_count', s.question_count,
          'duration_seconds', s.duration_seconds, 'max_score', s.max_score, 'first_number', s.first_number) order by s.position)
        from public.exam_blueprint_sections s where s.blueprint_id = v_blueprint.id
      ), '[]'::jsonb),
      'groups', v_groups
    ),
    'keys', v_keys,
    'question_ids', to_jsonb(v_question_ids),
    'media_ids', to_jsonb(array(select distinct m from unnest(v_media_ids) as m where m is not null order by m))
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_build_snapshot_base(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_build_snapshot_base(p_id uuid) is '
domain: exams
primary_entity: snapshot_base
purpose: Build snapshot base
reads: exams, exam_blueprints, exam_formats, exam_items, question_groups, questions, question_answer_keys, question_options, exam_blueprint_sections
writes: none
access: internal
sync_impact: none
';
