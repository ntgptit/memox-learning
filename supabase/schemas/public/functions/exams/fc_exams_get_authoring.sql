CREATE OR REPLACE FUNCTION public.fc_exams_get_authoring(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_exam public.exams;
  v_section public.exam_blueprint_sections;
  v_offset integer;
begin
  perform public.fc_exams_assert_exam_writable(p_id);
  select * into v_exam from public.exams where id = p_id;
  v_section := public.fc_exams_get_section(p_id);
  -- Numbers are the paper's: an exam counts its questions from 1, the paper from the section's first number (TOPIK I reading: 31).
  v_offset := v_section.first_number - 1;
  return jsonb_build_object(
    'exam', jsonb_build_object(
      'id', v_exam.id, 'title', v_exam.title, 'code', v_exam.code, 'status', v_exam.status, 'audio_mode', v_exam.audio_mode,
      'audio_media', public.fc_exams_get_authoring_media(v_exam.audio_media_id),
      'personal', v_exam.owner_user_id is not null or v_exam.owner_org_id is not null,
      -- TPK-KIND-03: the kind, and whether it is locked (a version was published once).
      'kind', v_exam.kind,
      'kind_locked', exists (select 1 from public.exam_versions v where v.exam_id = v_exam.id and not v.trial)),
    'frame', (
      select jsonb_build_object(
        'format_code', f.code, 'format_name', f.name, 'skill', v_section.skill, 'question_count', v_section.question_count,
        'duration_seconds', v_section.duration_seconds, 'max_score', v_section.max_score, 'points', to_jsonb(v_section.points), 'first_number', v_section.first_number)
      from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id where b.id = v_exam.blueprint_id),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', g.id, 'template_group_id', g.template_group_id, 'position', i.position,
          'template', (
            select jsonb_build_object(
              'label', tg.label, 'question_count', tg.question_count, 'has_passage', tg.has_passage, 'has_passage_image', tg.has_passage_image,
              'has_transcript', tg.has_transcript, 'question_content', tg.question_content,
              'question_contents', to_jsonb(tg.question_contents), 'has_example', tg.has_example, 'instruction', tg.instruction,
              'show_together', tg.show_together)
            from public.exam_blueprint_groups tg where tg.id = g.template_group_id),
          'first_number', v_offset + 1 + coalesce((
            select count(*) from public.exam_items pi join public.questions pq on pq.group_id = pi.group_id
            where pi.exam_id = p_id and pi.position < i.position and pq.status <> 'retired'), 0),
          'instruction', g.instruction, 'example', g.example, 'body', g.body, 'transcript', g.transcript,
          'media', public.fc_exams_get_authoring_media(g.media_id), 'audio_start_ms', g.audio_start_ms,
          'option_kind', g.option_kind, 'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode,
          'show_together', g.show_together, 'source_id', g.source_id,
          'questions', coalesce((
            select jsonb_agg(jsonb_build_object(
                'id', q.id, 'number', v_offset + public.fc_exams_get_question_number(p_id, q.id), 'type', q.type, 'prompt', q.prompt,
                'stem_boxes', to_jsonb(q.stem_boxes), 'media', public.fc_exams_get_authoring_media(q.media_id), 'points', q.points,
                'options', coalesce((
                  select jsonb_agg(jsonb_build_object('body', o.body, 'media', public.fc_exams_get_authoring_media(o.media_id)) order by o.position)
                  from public.question_options o where o.question_id = q.id), '[]'::jsonb),
                'correct', case when q.type = 'mcq' then k.correct end,
                'accepted', case when q.type = 'fill' then k.correct end,
                'explanation', coalesce(k.explanation, ''),
                'tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.question_tags t where t.question_id = q.id), '[]'::jsonb))
              order by q.position)
            from public.questions q left join public.question_answer_keys k on k.question_id = q.id
            where q.group_id = g.id and q.status <> 'retired'), '[]'::jsonb))
        order by i.position)
      from public.exam_items i join public.question_groups g on g.id = i.group_id
      where i.exam_id = p_id), '[]'::jsonb));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_authoring(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_get_authoring(p_id uuid) TO authenticated;

comment on function public.fc_exams_get_authoring(p_id uuid) is '
domain: exams
primary_entity: authoring
purpose: Get authoring
reads: exams, exam_blueprints, exam_formats, exam_items, questions, question_options, question_tags, question_answer_keys, question_groups
writes: none
access: authenticated
sync_impact: none
';
