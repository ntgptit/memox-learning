-- Admin and editor read the exam types and formats with their use (P4 design §6.1). Rollback: drop function public.fc_exams_list_exam_catalogue().

CREATE OR REPLACE FUNCTION public.fc_exams_list_exam_catalogue() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_content_editor();
  return jsonb_build_object(
    'types', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', t.id, 'code', t.code, 'name', t.name, 'sort_order', t.sort_order, 'active', t.active,
          'format_count', (select count(*) from public.exam_formats f where f.type_id = t.id))
        order by t.sort_order, t.code)
      from public.exam_types t
    ), '[]'::jsonb),
    'formats', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', f.id, 'type_id', f.type_id, 'code', f.code, 'level_code', f.level_code, 'level_name', f.level_name,
          'delivery', f.delivery, 'name', f.name, 'active', f.active,
          'frame_count', (select count(*) from public.exam_blueprints b where b.format_id = f.id),
          'exam_count', (select count(*) from public.exams e join public.exam_blueprints b on b.id = e.blueprint_id where b.format_id = f.id))
        order by f.code, f.delivery)
      from public.exam_formats f
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_exam_catalogue() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_exam_catalogue() TO authenticated;

comment on function public.fc_exams_list_exam_catalogue() is '
domain: exams
primary_entity: exam_catalogue
purpose: List the exam types and formats with how many formats, frames and exams use each (admin, editor)
reads: exam_types, exam_formats, exam_blueprints, exams
writes: none
access: authenticated
sync_impact: none
';
