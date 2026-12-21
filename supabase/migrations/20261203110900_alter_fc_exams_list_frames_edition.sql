-- The frame lists carry the edition of each blueprint (rounds whose lead-ins differ, 20261203110600), newest first within a skill.
-- Rollback: re-create both functions from their previous migration without 'edition'.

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
    join public.exam_formats f on f.id = b.format_id
    join public.exam_blueprint_sections s on s.blueprint_id = b.id
    where b.status = 'active'
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_frames() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_frames() TO authenticated;

comment on function public.fc_exams_list_frames() is '
domain: exams
primary_entity: frames
purpose: List frames
reads: exam_blueprints, exam_formats, exam_blueprint_sections
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_exams_list_template_frames() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  -- One row per exam, level, delivery and skill that has active group templates; the screen builds its dropdowns from them, and a step
  -- with a single value is chosen and hidden. A skill with several editions (rounds whose lead-ins differ) lists the newest first. Writing and speaking are not offered (no authoring screen yet); a computer delivery appears
  -- once its format is active.
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'blueprint_id', b.id, 'edition', b.edition, 'type_code', t.code, 'type_name', t.name, 'level_code', f.level_code, 'level_name', f.level_name,
        'delivery', f.delivery, 'skill', s.skill, 'question_count', s.question_count, 'duration_seconds', s.duration_seconds,
        'max_score', s.max_score, 'group_count', (select count(*) from public.exam_blueprint_groups g where g.section_id = s.id and g.active))
      order by t.sort_order, f.level_code, f.delivery desc, s.skill, b.effective_from desc, b.version desc)
    from public.exam_blueprints b
    join public.exam_formats f on f.id = b.format_id and f.active
    join public.exam_types t on t.id = f.type_id and t.active
    join public.exam_blueprint_sections s on s.blueprint_id = b.id and s.skill in ('listening', 'reading')
    where b.status = 'active'
      and exists (select 1 from public.exam_blueprint_groups g where g.section_id = s.id and g.active)
  ), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_template_frames() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_template_frames() TO authenticated;

comment on function public.fc_exams_list_template_frames() is '
domain: exams
primary_entity: template_frame
purpose: List the frames that have group templates, with their exam, level, delivery and skill, for the create-exam dropdowns
reads: exam_blueprints, exam_formats, exam_types, exam_blueprint_sections, exam_blueprint_groups
writes: none
access: authenticated
sync_impact: none
';
