-- One frame as JSON for the admin list and the audit rows (P4 design §6.2). Rollback: drop function public.fc_exams_get_frame_snapshot(uuid).

CREATE OR REPLACE FUNCTION public.fc_exams_get_frame_snapshot(p_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', b.id, 'format_id', b.format_id, 'version', b.version, 'status', b.status, 'edition', b.edition, 'effective_from', b.effective_from,
    'regulation_note', b.regulation_note, 'skill', s.skill, 'question_count', s.question_count, 'duration_seconds', s.duration_seconds,
    'max_score', s.max_score, 'first_number', s.first_number, 'points', to_jsonb(s.points),
    'bands', coalesce((
      select jsonb_agg(jsonb_build_object('level', x.level, 'min_total', x.min_total) order by x.level)
      from public.exam_scoring_bands x join public.exam_scoring_scales c on c.id = x.scale_id where c.blueprint_id = b.id and c.version = 1
    ), '[]'::jsonb))
  from public.exam_blueprints b
  left join public.exam_blueprint_sections s on s.blueprint_id = b.id and s.position = 1
  where b.id = p_id
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_frame_snapshot(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_frame_snapshot(p_id uuid) is '
domain: exams
primary_entity: frame
purpose: One frame as JSON (blueprint, its first section, the bands of its scale), for the admin list and the audit rows
reads: exam_blueprints, exam_blueprint_sections, exam_scoring_scales, exam_scoring_bands
writes: none
access: internal
sync_impact: none
';
