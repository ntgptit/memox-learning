CREATE OR REPLACE FUNCTION private.fc_classes_notify_assignment_created_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  -- A 'targets' assignment tells the learners when they are put in its targets (the trigger on that table).
  if new.scope <> 'class' then
    return null;
  end if;
  for v_user in
    select m.user_id from public.class_members m where m.class_id = new.class_id and m.role = 'student' and m.left_at is null
  loop
    perform public.fc_notifications_notify_assignment_given(new, v_user);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_assignment_created_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_assignment_created_trigger() is '
domain: classes
primary_entity: assignment_created
purpose: Trigger: notify assignment created
reads: class_members
writes: none
access: trigger
sync_impact: none
';
