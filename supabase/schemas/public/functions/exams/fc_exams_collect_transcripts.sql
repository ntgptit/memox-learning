CREATE OR REPLACE FUNCTION public.fc_exams_collect_transcripts(p_exam uuid, p_snapshot jsonb) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_object_agg(g.item ->> 'ref', q.transcript) filter (where btrim(q.transcript) <> ''), '{}'::jsonb)
  from jsonb_array_elements(p_snapshot -> 'groups') as g(item)
  join public.exam_items i on i.exam_id = p_exam and i.position = (g.item ->> 'position')::integer
  join public.question_groups q on q.id = i.group_id
$$;

REVOKE ALL ON FUNCTION public.fc_exams_collect_transcripts(p_exam uuid, p_snapshot jsonb) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_collect_transcripts(p_exam uuid, p_snapshot jsonb) is '
domain: exams
primary_entity: transcripts
purpose: Collect transcripts
reads: exam_items, question_groups
writes: none
access: internal
sync_impact: none
';
