CREATE OR REPLACE FUNCTION public.fc_exams_check_rows(p_id uuid) RETURNS TABLE(item_position integer, group_id uuid, skill text, kind text, body text, media_id uuid, source_license text, question_count integer, score integer, not_approved integer, retired integer, section_position integer)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select i.position, g.id, g.skill, g.kind, g.body, g.media_id, s.license,
    (select count(*) from public.questions q where q.group_id = g.id and q.status <> 'retired')::integer,
    coalesce((select sum(q.points) from public.questions q where q.group_id = g.id and q.status <> 'retired'), 0)::integer,
    (select count(*) from public.questions q where q.group_id = g.id and q.status in ('draft', 'review'))::integer,
    (select count(*) from public.questions q where q.group_id = g.id and q.status = 'retired')::integer,
    (select b.position from public.exam_blueprint_sections b join public.exams e on e.blueprint_id = b.blueprint_id
     where e.id = p_id and b.skill = g.skill)
  from public.exam_items i
  join public.question_groups g on g.id = i.group_id
  join public.content_sources s on s.id = g.source_id
  where i.exam_id = p_id
$$;

REVOKE ALL ON FUNCTION public.fc_exams_check_rows(p_id uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_check_rows(p_id uuid) is '
domain: exams
primary_entity: rows
purpose: Check rows
reads: questions, exam_blueprint_sections, exams, exam_items, question_groups, content_sources
writes: none
access: internal
sync_impact: none
';
