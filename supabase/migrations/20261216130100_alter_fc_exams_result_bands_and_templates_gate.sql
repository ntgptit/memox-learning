-- Include scoring bands in fc_exams_get_my_result (trial parity) and gate non-active frame templates in fc_exams_list_group_templates.
-- Safe to re-run (CREATE OR REPLACE FUNCTION).

CREATE OR REPLACE FUNCTION public.fc_exams_get_my_result(p_attempt uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_attempt public.exam_attempts;
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_exams_close_overdue_attempts();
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

CREATE OR REPLACE FUNCTION public.fc_exams_list_group_templates(p_blueprint_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  if not exists (
    select 1 from public.exam_blueprints b
    where b.id = p_blueprint_id
      and (b.status = 'active' or public.fc_accounts_check_permission('exams.edit') or public.fc_accounts_check_permission('exams.templates.manage'))
  ) then
    raise exception 'unknown frame' using errcode = '23503';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', g.id, 'position', g.position, 'label', g.label, 'first_question', g.first_question, 'question_count', g.question_count,
        'instruction', g.instruction, 'has_example', g.has_example, 'has_passage', g.has_passage, 'has_passage_image', g.has_passage_image,
        'has_transcript', g.has_transcript, 'question_content', g.question_content, 'option_kind', g.option_kind,
        'option_columns', g.option_columns, 'prompt_mode', g.prompt_mode, 'show_together', g.show_together)
      order by s.position, g.position)
    from public.exam_blueprint_sections s
    join public.exam_blueprint_groups g on g.section_id = s.id and g.active
    where s.blueprint_id = p_blueprint_id
  ), '[]'::jsonb);
end;
$$;
