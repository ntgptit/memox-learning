CREATE OR REPLACE FUNCTION public.fc_classes_get_assignment_teacher_payload(p_assignment public.class_assignments) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'id', p_assignment.id,
    'class_id', p_assignment.class_id,
    'version_id', p_assignment.version_id,
    'exam_id', v.exam_id,
    'exam_title', v.snapshot -> 'exam' ->> 'title',
    'version', v.version,
    'version_unpublished_at', v.unpublished_at,
    'mode', p_assignment.mode,
    'scope', p_assignment.scope,
    'target_user_ids', coalesce((
      select jsonb_agg(t.user_id order by t.added_at, t.user_id)
      from public.class_assignment_targets t where t.assignment_id = p_assignment.id and t.removed_at is null
    ), '[]'::jsonb),
    'opens_at', p_assignment.opens_at,
    'due_at', p_assignment.due_at,
    'max_attempts', p_assignment.max_attempts,
    'grading_policy', p_assignment.grading_policy,
    'grading_policy_changed_at', p_assignment.grading_policy_changed_at,
    'created_by', p_assignment.created_by,
    'created_at', p_assignment.created_at,
    'revoked_at', p_assignment.revoked_at,
    'status', public.fc_classes_get_assignment_status(p_assignment, c.archived_at)
  ) || public.fc_classes_get_assignment_progress(p_assignment)
  from public.exam_versions v, public.classes c
  where v.id = p_assignment.version_id and c.id = p_assignment.class_id
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_assignment_teacher_payload(p_assignment public.class_assignments) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_assignment_teacher_payload(p_assignment public.class_assignments) is '
domain: classes
primary_entity: assignment_teacher_payload
purpose: Get assignment teacher payload
reads: class_assignment_targets, exam_versions
writes: none
access: internal
sync_impact: none
';
