CREATE OR REPLACE FUNCTION private.fc_classes_notify_assignment_revoked_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
begin
  if old.revoked_at is not null or new.revoked_at is null then
    return null;
  end if;
  for v_user in
    select distinct p.user_id from public.class_member_periods p
    where p.class_id = new.class_id and p.role = 'student' and p.left_at is null and public.fc_classes_get_assignment_period_grants(new, p)
  loop
    perform public.fc_notifications_create_notification(v_user, 'class.assignment_changed',
      public.fc_notifications_get_assignment_payload(new) || jsonb_build_object('change', 'revoked'), 'class_assignment', new.id);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_assignment_revoked_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_assignment_revoked_trigger() is '
domain: classes
primary_entity: assignment_revoked
purpose: Trigger: notify assignment revoked
reads: class_member_periods
writes: none
access: trigger
sync_impact: none
';
