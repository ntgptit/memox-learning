CREATE OR REPLACE FUNCTION public.fc_classes_accept_class_invite(p_invite uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_invite public.class_invites;
  v_class public.classes;
  v_member public.class_members;
  v_was_member boolean;
begin
  perform public.fc_accounts_assert_signed_in();
  perform public.fc_classes_attach_email_invites(v_user);
  if not exists (select 1 from public.user_profiles where user_id = v_user) then
    raise exception 'set a display name before joining a class' using errcode = '23502';
  end if;
  select * into v_invite from public.class_invites i where i.id = p_invite and i.kind = 'email' and i.invitee_user_id = v_user for update;
  if not found or v_invite.accepted_at is not null or v_invite.revoked_at is not null or (v_invite.expires_at is not null and v_invite.expires_at <= now()) then
    raise exception 'no such invite' using errcode = 'P0002';
  end if;
  select * into v_class from public.classes c where c.id = v_invite.class_id for share;
  if v_class.archived_at is not null then
    raise exception 'no such invite' using errcode = 'P0002';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
  select * into v_member from public.class_members m where m.class_id = v_class.id and m.user_id = v_user for update;
  v_was_member := found;
  if v_was_member and v_member.role = 'teacher' then
    raise exception 'a teacher of the class cannot join it as a student' using errcode = '23514';
  end if;
  update public.class_invites set accepted_at = now() where id = v_invite.id;
  if v_was_member and v_member.left_at is null then
    return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', true);
  end if;
  insert into public.class_members (class_id, user_id, role) values (v_class.id, v_user, 'student')
  on conflict (class_id, user_id) do update set left_at = null, joined_at = now();
  insert into public.class_member_periods (class_id, user_id, role, joined_via) values (v_class.id, v_user, 'student', 'email');
  return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_accept_class_invite(p_invite uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_accept_class_invite(p_invite uuid) TO authenticated;

comment on function public.fc_classes_accept_class_invite(p_invite uuid) is '
domain: classes
primary_entity: class_invite
purpose: The invited person accepts an e-mail invite and joins the class as a student, with a new membership period (E14)
reads: class_invites, classes, class_members, organizations, user_profiles
writes: class_invites, class_members, class_member_periods
access: authenticated
sync_impact: class_members
';
