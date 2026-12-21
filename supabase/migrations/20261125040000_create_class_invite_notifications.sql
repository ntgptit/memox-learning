-- WBS-NTF-BE-007 and the rest of WBS-NTF-BE-010 (docs/product/features/notifications.md section 4.1, E14, N2, N6): the invited person sees the invite in the inbox
-- (class.invite, needs an action, counts on the badge) and it becomes "handled" when accepted or revoked, or when it expires (the notification's expires_at, which the
-- purge job resolves); the teacher who invited hears that it was accepted (class.invite_answered, merged per class). The trigger works on class_invites rows,
-- so it covers an invite made for an account and one handed to an account after sign-up; nothing tells a teacher who has an account.
-- A student who joins by an e-mail invite no longer raises class.member_joined for the teachers: they get class.invite_answered instead.
-- Rollback: drop the trigger class_invites_notify and the new function; restore the previous body of fc_classes_notify_class_member_joined_trigger
-- (20261120102000_create_classes_functions.sql).

CREATE OR REPLACE FUNCTION private.fc_classes_notify_class_invite_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_name text;
begin
  if new.kind <> 'email' then
    return null;
  end if;
  select c.name into v_name from public.classes c where c.id = new.class_id;

  -- The invite reaches an account: made for one, or handed to the account that owns the address after sign-up. The row stays the source of truth (N2).
  if new.invitee_user_id is not null and new.accepted_at is null and new.revoked_at is null
     and (tg_op = 'INSERT' or old.invitee_user_id is distinct from new.invitee_user_id) then
    perform public.fc_notifications_create_notification(new.invitee_user_id, 'class.invite', jsonb_build_object('class_id', new.class_id, 'class_name', v_name),
      'class_invite', new.id, null, new.expires_at);
  end if;

  if tg_op = 'UPDATE' and old.accepted_at is null and new.accepted_at is not null then
    perform public.fc_notifications_resolve_notifications('class_invite', new.id);
    -- The teacher who invited hears that it was accepted (merged per class); someone who no longer teaches the class does not.
    if new.created_by is not null and public.fc_classes_check_class_teacher_of(new.created_by, new.class_id) then
      perform public.fc_notifications_create_notification(new.created_by, 'class.invite_answered', jsonb_build_object('class_id', new.class_id, 'class_name', v_name),
        'class', new.class_id, 'invite_answered:' || new.class_id::text);
    end if;
  end if;

  if tg_op = 'UPDATE' and old.revoked_at is null and new.revoked_at is not null then
    perform public.fc_notifications_resolve_notifications('class_invite', new.id);
  end if;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_classes_notify_class_invite_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_classes_notify_class_invite_trigger() is '
domain: classes
primary_entity: class_invite
purpose: Notify an invited account (class.invite), resolve it on accept or revoke, and tell the inviting teacher it was accepted (class.invite_answered, merged per class); expiry is the notification expires_at (E14, NTF-BE-007)
reads: classes, class_members, org_members
writes: notifications
access: internal
sync_impact: notifications
';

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

CREATE TRIGGER class_invites_notify AFTER INSERT OR UPDATE OF invitee_user_id, accepted_at, revoked_at ON public.class_invites FOR EACH ROW EXECUTE FUNCTION private.fc_classes_notify_class_invite_trigger();
