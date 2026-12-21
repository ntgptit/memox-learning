CREATE OR REPLACE FUNCTION public.fc_exams_list_my_exams() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'code', e.code, 'title', e.title, 'status', e.status, 'archived_at', e.archived_at,
      'format_name', f.name, 'blueprint_id', b.id, 'blueprint_version', b.version,
      'group_count', (select count(*) from public.exam_items i where i.exam_id = e.id),
      'question_count', (
        select count(*) from public.exam_items i join public.questions q on q.group_id = i.group_id
        where i.exam_id = e.id and q.status <> 'retired'),
      'total_questions', (select coalesce(sum(s.question_count), 0) from public.exam_blueprint_sections s where s.blueprint_id = b.id),
      'updated_at', e.updated_at)
    order by e.archived_at nulls first, e.updated_at desc, e.id), '[]'::jsonb)
  from public.exams e
  join public.exam_blueprints b on b.id = e.blueprint_id
  join public.exam_formats f on f.id = b.format_id
  where e.owner_user_id = (select auth.uid())
$$;

REVOKE ALL ON FUNCTION public.fc_exams_list_my_exams() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_exams_list_my_exams() TO authenticated;

comment on function public.fc_exams_list_my_exams() is '
domain: exams
primary_entity: my_exams
purpose: List my exams
reads: exam_items, questions, exam_blueprint_sections, exams, exam_blueprints, exam_formats
writes: none
access: authenticated
sync_impact: none
';
