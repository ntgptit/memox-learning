CREATE OR REPLACE FUNCTION private.fc_classes_notify_assignments_on_join_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_assignment public.class_assignments;
begin
  if new.role <> 'student' then
    return null;
  end if;
  for v_assignment in
    select a.* from public.class_assignments a
    where a.class_id = new.class_id and a.scope = 'class' and a.revoked_at is null and (a.due_at is null or a.due_at > now())
      and public.fc_classes_get_assignment_period_grants(a, new)
    order by a.created_at, a.id
  loop
    perform public.fc_notifications_notify_assignment_given(v_assignment, new.user_id);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_assignments_on_join_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_assignments_on_join_trigger() is '
domain: classes
primary_entity: assignments_on_join
purpose: Trigger: notify assignments on join
reads: class_assignments
writes: none
access: trigger
sync_impact: none
';
