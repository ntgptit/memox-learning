CREATE OR REPLACE FUNCTION private.fc_classes_notify_class_member_joined_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_teacher uuid;
  v_name text;
begin
  -- A teacher who put the learner in the class already knows; one who invited them by e-mail hears it as class.invite_answered.
  if new.role <> 'student' or new.joined_via in ('teacher', 'email') then
    return null;
  end if;
  select c.name into v_name from public.classes c where c.id = new.class_id;
  for v_teacher in select public.fc_classes_list_teacher_user_ids(new.class_id)
  loop
    perform public.fc_notifications_create_notification(v_teacher, 'class.member_joined', jsonb_build_object('class_id', new.class_id, 'class_name', v_name),
      'class', new.class_id, 'member_joined:' || new.class_id::text);
  end loop;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_class_member_joined_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_class_member_joined_trigger() is '
domain: classes
primary_entity: class_member_joined
purpose: Trigger: notify class member joined
reads: classes
writes: none
access: trigger
sync_impact: none
';
