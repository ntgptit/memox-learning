CREATE OR REPLACE FUNCTION private.fc_classes_notify_grading_policy_changed_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  if new.grading_policy is not distinct from old.grading_policy then
    return null;
  end if;
  for v_user in
    select distinct x.user_id from public.exam_attempts x where x.assignment_id = new.id and x.assignment_status = 'counted'
  loop
    perform public.fc_notifications_create_notification(v_user, 'class.result_ready', public.fc_notifications_get_assignment_payload(new) || jsonb_build_object('change', 'policy'),
      'class_assignment', new.id);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_grading_policy_changed_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_grading_policy_changed_trigger() is '
domain: classes
primary_entity: grading_policy_changed
purpose: Trigger: notify grading policy changed
reads: exam_attempts
writes: none
access: trigger
sync_impact: none
';
