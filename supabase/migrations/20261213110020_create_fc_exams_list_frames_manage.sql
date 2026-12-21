-- Admin and editor read every frame with its use (P4 design §6.2). Rollback: drop function public.fc_exams_list_frames_manage().

CREATE OR REPLACE FUNCTION public.fc_exams_list_frames_manage() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_content_editor();
  return coalesce((
    select jsonb_agg(public.fc_exams_get_frame_snapshot(b.id) || jsonb_build_object(
        'format_code', f.code, 'format_name', f.name, 'delivery', f.delivery, 'level_name', f.level_name, 'type_name', t.name,
        'section_id', s.id,
        'group_count', (select count(*) from public.exam_blueprint_groups g where g.section_id = s.id and g.active),
        'consistent', s.id is not null and public.fc_exams_check_template_ranges(s.id),
        'exam_count', (select count(*) from public.exams e where e.blueprint_id = b.id),
        'published_count', (select count(*) from public.exam_versions v where v.blueprint_id = b.id))
      order by f.code, f.delivery, s.skill, b.edition nulls first, b.version desc)
    from public.exam_blueprints b
    join public.exam_formats f on f.id = b.format_id
    left join public.exam_types t on t.id = f.type_id
    left join public.exam_blueprint_sections s on s.blueprint_id = b.id and s.position = 1
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_frames_manage() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_frames_manage() TO authenticated;

comment on function public.fc_exams_list_frames_manage() is '
domain: exams
primary_entity: frame
purpose: List every frame of every status with its format, section, scale, template groups and how many exams use it (admin, editor)
reads: exam_blueprints, exam_formats, exam_types, exam_blueprint_sections, exam_blueprint_groups, exam_scoring_scales, exam_scoring_bands, exams, exam_versions
writes: none
access: authenticated
sync_impact: none
';
