CREATE OR REPLACE FUNCTION private.fc_classes_notify_assignment_target_added_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
begin
  select * into v_assignment from public.class_assignments where id = new.assignment_id;
  perform public.fc_notifications_notify_assignment_given(v_assignment, new.user_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_assignment_target_added_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_assignment_target_added_trigger() is '
domain: classes
primary_entity: assignment_target_added
purpose: Trigger: notify assignment target added
reads: class_assignments
writes: none
access: trigger
sync_impact: none
';
