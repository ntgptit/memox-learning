CREATE OR REPLACE FUNCTION private.fc_exams_notify_attempt_submitted_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
  v_teacher uuid;
begin
  if new.assignment_id is null or new.status <> 'submitted' or new.assignment_status not in ('counted', 'pending_verification')
     or (tg_op = 'UPDATE' and old.status = 'submitted') then
    return null;
  end if;
  select * into v_assignment from public.class_assignments where id = new.assignment_id;
  if not found then
    return null;
  end if;
  for v_teacher in select public.fc_classes_list_teacher_user_ids(v_assignment.class_id)
  loop
    perform public.fc_notifications_create_notification(v_teacher, 'class.attempt_submitted', public.fc_notifications_get_assignment_payload(v_assignment),
      'class_assignment', v_assignment.id, 'attempt_submitted:' || v_assignment.id::text);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_notify_attempt_submitted_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_notify_attempt_submitted_trigger() is '
domain: exams
primary_entity: attempt_submitted
purpose: Trigger: notify attempt submitted
reads: class_assignments
writes: none
access: trigger
sync_impact: none
';
