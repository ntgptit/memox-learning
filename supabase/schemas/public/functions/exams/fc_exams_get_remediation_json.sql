CREATE OR REPLACE FUNCTION public.fc_exams_get_remediation_json(p_drill public.class_remediation_drills) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_drill.id, 'classId', p_drill.class_id, 'versionId', p_drill.version_id, 'examId', v.exam_id, 'examTitle', x.title,
    'title', p_drill.title, 'questionRefs', to_jsonb(p_drill.question_refs),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('ref', q.ref, 'number', q.number, 'skill', q.skill) order by r.position)
      from unnest(p_drill.question_refs) with ordinality as r(ref, position)
      join public.exam_version_index q on q.version_id = p_drill.version_id and q.ref = r.ref
    ), '[]'::jsonb),
    'dueAt', p_drill.due_at, 'createdBy', p_drill.created_by, 'createdAt', p_drill.created_at
  )
  from public.exam_versions v
  join public.exams x on x.id = v.exam_id
  where v.id = p_drill.version_id
$$;

REVOKE ALL ON FUNCTION public.fc_exams_get_remediation_json(p_drill public.class_remediation_drills) FROM PUBLIC, anon, authenticated;

comment on function public.fc_exams_get_remediation_json(p_drill public.class_remediation_drills) is '
domain: exams
primary_entity: class_remediation
purpose: Get the JSON of a class remediation drill with the number and skill of each of its questions
reads: exam_versions, exams, exam_version_index
writes: none
access: internal
sync_impact: none
';
