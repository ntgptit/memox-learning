CREATE OR REPLACE FUNCTION public.fc_classes_get_assignment_status(p_assignment public.class_assignments, p_class_archived_at timestamp with time zone) RETURNS text
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select case
    when p_assignment.revoked_at is not null then 'revoked'
    when p_class_archived_at is not null then 'closed'
    when p_assignment.opens_at > now() then 'scheduled'
    when p_assignment.due_at < now() then 'overdue'
    else 'open'
  end
$$;

REVOKE ALL ON FUNCTION public.fc_classes_get_assignment_status(p_assignment public.class_assignments, p_class_archived_at timestamp with time zone) FROM PUBLIC, anon, authenticated;

comment on function public.fc_classes_get_assignment_status(p_assignment public.class_assignments, p_class_archived_at timestamp with time zone) is '
domain: classes
primary_entity: assignment_status
purpose: Get assignment status
reads: none
writes: none
access: internal
sync_impact: none
';
