CREATE OR REPLACE FUNCTION private.fc_classes_notify_assignment_target_removed_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
begin
  if old.removed_at is not null or new.removed_at is null then
    return null;
  end if;
  select * into v_assignment from public.class_assignments where id = new.assignment_id;
  if v_assignment.revoked_at is not null then
    return null;
  end if;
  perform public.fc_notifications_create_notification(new.user_id, 'class.assignment_changed',
    public.fc_notifications_get_assignment_payload(v_assignment) || jsonb_build_object('change', 'removed'), 'class_assignment', v_assignment.id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_assignment_target_removed_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_assignment_target_removed_trigger() is '
domain: classes
primary_entity: assignment_target_removed
purpose: Trigger: notify assignment target removed
reads: class_assignments
writes: none
access: trigger
sync_impact: none
';
