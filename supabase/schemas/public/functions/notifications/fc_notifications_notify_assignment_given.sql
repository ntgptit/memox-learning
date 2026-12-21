CREATE OR REPLACE FUNCTION public.fc_notifications_notify_assignment_given(p_assignment public.class_assignments, p_user uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.fc_notifications_create_notification(p_user, 'class.assignment_new', public.fc_notifications_get_assignment_payload(p_assignment),
    'class', p_assignment.class_id, 'assignment_new:' || p_assignment.class_id::text)
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_notify_assignment_given(p_assignment public.class_assignments, p_user uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_notifications_notify_assignment_given(p_assignment public.class_assignments, p_user uuid) is '
domain: notifications
primary_entity: assignment_given
purpose: Notify assignment given
reads: none
writes: none
access: internal
sync_impact: none
';
