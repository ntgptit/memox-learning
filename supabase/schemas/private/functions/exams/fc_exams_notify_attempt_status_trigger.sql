CREATE OR REPLACE FUNCTION private.fc_exams_notify_attempt_status_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_old text;
  v_assignment public.class_assignments;
  v_pending integer;
  v_teacher uuid;
  v_payload jsonb;
begin
  if new.assignment_id is null then
    return null;
  end if;
  v_old := case when tg_op = 'INSERT' then null else old.assignment_status end;
  if new.assignment_status is not distinct from v_old then
    return null;
  end if;
  select * into v_assignment from public.class_assignments where id = new.assignment_id;
  if not found then
    return null;
  end if;
  v_payload := public.fc_notifications_get_assignment_payload(v_assignment);

  select count(*) into v_pending from public.exam_attempts x where x.assignment_id = new.assignment_id and x.assignment_status = 'pending_verification';

  if new.assignment_status = 'pending_verification' then
    for v_teacher in select public.fc_classes_list_teacher_user_ids(v_assignment.class_id)
    loop
      perform public.fc_notifications_create_notification(v_teacher, 'class.attempt_pending', v_payload || jsonb_build_object('pending', v_pending),
        'assignment_pending', new.assignment_id, 'attempt_pending:' || new.assignment_id::text);
    end loop;
    return null;
  end if;

  if v_old = 'pending_verification' then
    -- The teacher decided: the learner is told, and the teachers' rows stop waiting once nothing is left to decide.
    perform public.fc_notifications_create_notification(new.user_id, 'class.attempt_decided',
      v_payload || jsonb_build_object('decision', new.assignment_status, 'reason', new.assignment_note), 'exam_attempt', new.id);
    if v_pending = 0 then
      perform public.fc_notifications_resolve_notifications('assignment_pending', new.assignment_id);
    end if;
    -- The number the teachers' rows show follows what still waits.
    update public.notifications set payload = jsonb_set(payload, '{pending}', to_jsonb(v_pending))
     where ref_kind = 'assignment_pending' and ref_id = new.assignment_id and actionable;
    return null;
  end if;

  -- An attempt the server did not count when it arrived: the learner is told why (E27).
  if tg_op = 'INSERT' and new.assignment_status = 'personal' and new.assignment_note is not null then
    perform public.fc_notifications_create_notification(new.user_id, 'class.attempt_decided',
      v_payload || jsonb_build_object('decision', 'personal', 'reason', new.assignment_note), 'exam_attempt', new.id);
  end if;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_exams_notify_attempt_status_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_exams_notify_attempt_status_trigger() is '
domain: exams
primary_entity: attempt_status
purpose: Trigger: notify attempt status
reads: class_assignments, exam_attempts
writes: notifications
access: trigger
sync_impact: notifications
';
