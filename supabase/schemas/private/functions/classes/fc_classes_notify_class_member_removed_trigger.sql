CREATE OR REPLACE FUNCTION private.fc_classes_notify_class_member_removed_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if new.role <> 'student' or old.left_at is not null or new.left_at is null then
    return null;
  end if;
  if (select auth.uid()) is not distinct from new.user_id then
    return null;
  end if;
  perform public.fc_notifications_create_notification(new.user_id, 'class.removed',
    jsonb_build_object('class_id', new.class_id, 'class_name', (select c.name from public.classes c where c.id = new.class_id)),
    'class', new.class_id);
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_class_member_removed_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_class_member_removed_trigger() is '
domain: classes
primary_entity: class_member_removed
purpose: Trigger: notify class member removed
reads: classes
writes: none
access: trigger
sync_impact: none
';
