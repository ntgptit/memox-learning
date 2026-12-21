CREATE OR REPLACE FUNCTION public.fc_classes_join_class_by_token(p_token text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_invite public.class_invites;
  v_class public.classes;
  v_member public.class_members;
  v_used_before boolean;
begin
  perform public.fc_accounts_assert_signed_in();
  if not exists (select 1 from public.user_profiles where user_id = v_user) then
    raise exception 'set a display name before joining a class' using errcode = '23502';
  end if;
  -- The invite row is the lock: two new people at the last place wait for each other.
  select * into v_invite from public.class_invites
  where token_hash = public.fc_classes_hash_invite_token(btrim(coalesce(p_token, ''))) and kind = 'link'
  for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at <= now() then
    raise exception 'no class with this link' using errcode = 'P0002';
  end if;
  select * into v_class from public.classes where id = v_invite.class_id;
  if v_class.archived_at is not null then
    raise exception 'no class with this link' using errcode = 'P0002';
  end if;
  if v_class.owner_org_id is not null then
    perform public.fc_organizations_assert_org_active(v_class.owner_org_id);
  end if;
  select * into v_member from public.class_members where class_id = v_class.id and user_id = v_user for update;
  if found and v_member.role = 'teacher' then
    raise exception 'a teacher of the class cannot join it as a student' using errcode = '23514';
  end if;
  if found and v_member.left_at is null then
    return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', true);
  end if;
  v_used_before := exists (select 1 from public.class_invite_uses where invite_id = v_invite.id and user_id = v_user);
  if not v_used_before and v_invite.max_uses is not null and v_invite.used_count >= v_invite.max_uses then
    raise exception 'this invite link is full' using errcode = '53400';
  end if;
  insert into public.class_members (class_id, user_id, role) values (v_class.id, v_user, 'student')
  on conflict (class_id, user_id) do update set left_at = null, joined_at = now();
  insert into public.class_member_periods (class_id, user_id, role, joined_via) values (v_class.id, v_user, 'student', 'link');
  insert into public.class_invite_uses (invite_id, user_id) values (v_invite.id, v_user);
  if not v_used_before then
    update public.class_invites set used_count = used_count + 1 where id = v_invite.id;
  end if;
  return jsonb_build_object('id', v_class.id, 'name', v_class.name, 'already_member', false);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_classes_join_class_by_token(p_token text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_classes_join_class_by_token(p_token text) TO authenticated;

comment on function public.fc_classes_join_class_by_token(p_token text) is '
domain: classes
primary_entity: class_by_token
purpose: Join class by token
reads: user_profiles, class_invites, classes, class_members, class_invite_uses
writes: class_invites
access: authenticated
sync_impact: none
';
