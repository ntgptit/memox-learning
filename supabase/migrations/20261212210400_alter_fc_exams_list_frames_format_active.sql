-- The frame list for new exams leaves out inactive exam types and formats (TPK-BPR-05). Rollback: the previous body is in 20261203110900_alter_fc_exams_list_frames_edition.sql.

CREATE OR REPLACE FUNCTION public.fc_exams_list_frames() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'blueprint_id', b.id, 'edition', b.edition, 'format_code', f.code, 'format_name', f.name, 'skill', s.skill,
        'question_count', s.question_count, 'duration_seconds', s.duration_seconds, 'max_score', s.max_score)
      order by f.code, s.skill, b.effective_from desc, b.version desc)
    from public.exam_blueprints b
    join public.exam_formats f on f.id = b.format_id and f.active
    left join public.exam_types t on t.id = f.type_id
    join public.exam_blueprint_sections s on s.blueprint_id = b.id
    where b.status = 'active' and (t.id is null or t.active)
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_frames() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_frames() TO authenticated;

comment on function public.fc_exams_list_frames() is '
domain: exams
primary_entity: frames
purpose: List frames
reads: exam_blueprints, exam_formats, exam_types, exam_blueprint_sections
writes: none
access: authenticated
sync_impact: none
';
