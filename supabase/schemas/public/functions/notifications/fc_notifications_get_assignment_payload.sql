CREATE OR REPLACE FUNCTION public.fc_notifications_get_assignment_payload(p_assignment public.class_assignments) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'class_id', p_assignment.class_id,
    'class_name', c.name,
    'assignment_id', p_assignment.id,
    'exam_title', v.snapshot -> 'exam' ->> 'title',
    'mode', p_assignment.mode,
    'due_at', p_assignment.due_at
  )
  from public.classes c, public.exam_versions v
  where c.id = p_assignment.class_id and v.id = p_assignment.version_id
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_get_assignment_payload(p_assignment public.class_assignments) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_get_assignment_payload(p_assignment public.class_assignments) is '
domain: notifications
primary_entity: assignment_payload
purpose: Get assignment payload
reads: classes
writes: none
access: internal
sync_impact: none
';
