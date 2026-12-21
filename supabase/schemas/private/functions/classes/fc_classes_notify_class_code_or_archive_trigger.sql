CREATE OR REPLACE FUNCTION private.fc_classes_notify_class_code_or_archive_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid;
  v_payload jsonb := jsonb_build_object('class_id', new.id, 'class_name', new.name);
  v_actor uuid := (select auth.uid());
begin
  if new.join_code is distinct from old.join_code then
    for v_user in select public.fc_classes_list_teacher_user_ids(new.id)
    loop
      if v_user is distinct from v_actor then
        perform public.fc_notifications_create_notification(v_user, 'class.code_rotated', v_payload || jsonb_build_object('change', 'code'), 'class', new.id);
      end if;
    end loop;
  end if;
  if old.archived_at is null and new.archived_at is not null then
    for v_user in
      select m.user_id from public.class_members m where m.class_id = new.id and m.role = 'student' and m.left_at is null
      union
      select t from public.fc_classes_list_teacher_user_ids(new.id) t
    loop
      if v_user is distinct from v_actor then
        perform public.fc_notifications_create_notification(v_user, 'class.code_rotated', v_payload || jsonb_build_object('change', 'archived'), 'class', new.id);
      end if;
    end loop;
  end if;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_class_code_or_archive_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_class_code_or_archive_trigger() is '
domain: classes
primary_entity: class_code_or_archive
purpose: Trigger: notify class code or archive
reads: class_members
writes: none
access: trigger
sync_impact: none
';
