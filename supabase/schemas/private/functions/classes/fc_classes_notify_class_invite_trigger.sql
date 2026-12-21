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
