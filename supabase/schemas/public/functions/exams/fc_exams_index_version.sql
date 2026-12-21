CREATE OR REPLACE FUNCTION public.fc_exams_index_version(p_version uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  insert into public.exam_version_index (version_id, ref, number, skill, group_ref, type, points, question_id)
  -- The number the paper prints (TOPIK I reading: 31..70).
  select v.id, q.item ->> 'ref', public.fc_exams_get_paper_number(v.snapshot, (row_number() over (order by g.ordinality, q.ordinality))::integer), g.item ->> 'skill', g.item ->> 'ref',
    q.item ->> 'type', (q.item ->> 'points')::integer, (k.keys -> (q.item ->> 'ref') ->> 'question_id')::uuid
  from public.exam_versions v
  join public.exam_version_keys k on k.version_id = v.id
  cross join lateral jsonb_array_elements(v.snapshot -> 'groups') with ordinality as g(item, ordinality)
  cross join lateral jsonb_array_elements(g.item -> 'questions') with ordinality as q(item, ordinality)
  where v.id = p_version
$$;

REVOKE ALL ON FUNCTION public.fc_exams_index_version(p_version uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_index_version(p_version uuid) is '
domain: exams
primary_entity: version
purpose: Index version
reads: exam_versions, exam_version_keys
writes: none
access: internal
sync_impact: none
';
