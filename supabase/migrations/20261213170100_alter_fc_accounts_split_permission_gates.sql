-- Account gates move from users.manage to the permission of each action (P5 design section 12, Q7): users.edit, users.deactivate, users.delete, users.invite.
-- fc_accounts_assert_manage_account now takes the permission of the action; its old one-argument form is dropped (internal, revoked from every client role).
-- Rollback plan: re-run the bodies of 20261213140000_alter_fc_accounts_permission_gates.sql for these routines, then drop the two-argument form.

drop function public.fc_accounts_assert_manage_account(uuid);

CREATE OR REPLACE FUNCTION public.fc_accounts_assert_manage_account(p_target uuid, p_permission text) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_permission(p_permission);
  if not exists (select 1 from auth.users where id = p_target) then
    raise exception 'unknown user' using errcode = '23503';
  end if;
  if p_target = (select auth.uid()) then
    raise exception 'an admin cannot manage their own account here' using errcode = '23514';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_target and role_code = 'super_admin') then
    raise exception 'a super admin account cannot be changed here' using errcode = '23514';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_target and role_code = 'admin') and not (select public.fc_accounts_check_permission('admins.manage')) then
    raise exception 'only a super admin can change an admin account' using errcode = '42501';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_assert_manage_account(p_target uuid, p_permission text) FROM PUBLIC, anon, authenticated;

comment on function public.fc_accounts_assert_manage_account(p_target uuid, p_permission text) is '
domain: accounts
primary_entity: manage_account
purpose: Assert the signed-in account may act on another account: holds the permission of the action (users.edit, users.deactivate, users.delete or users.invite), the target exists, is not the actor nor a super admin, and an admin target needs admins.manage
reads: auth.users, user_roles
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v public.user_profiles;
  v_before jsonb;
  v_after jsonb;
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.edit');
  v := public.fc_accounts_normalize_profile(p_display_name, p_native_language_id, p_learning_goal);
  select jsonb_build_object('display_name', p.display_name, 'native_language_id', p.native_language_id, 'learning_goal', p.learning_goal)
  into v_before
  from public.user_profiles p where p.user_id = p_user;
  v_before := coalesce(v_before, jsonb_build_object('display_name', null, 'native_language_id', null, 'learning_goal', null));
  v_after := jsonb_build_object('display_name', v.display_name, 'native_language_id', v.native_language_id, 'learning_goal', v.learning_goal);
  if v_before = v_after then
    return;
  end if;
  insert into public.user_profiles (user_id, display_name, native_language_id, learning_goal)
  values (p_user, v.display_name, v.native_language_id, v.learning_goal)
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        native_language_id = excluded.native_language_id,
        learning_goal = excluded.learning_goal,
        updated_at = now();
  perform public.fc_admin_write_audit('user.profile_updated', 'user', p_user::text, v_before, v_after);
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

REVOKE ALL ON FUNCTION public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) TO authenticated;

comment on function public.fc_accounts_update_user_profile(p_user uuid, p_display_name text, p_native_language_id smallint, p_learning_goal text) is '
domain: accounts
primary_entity: user_profile
purpose: Update user profile
reads: user_profiles
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_deactivate_user(p_user uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.deactivate');
  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'a reason of 1 to 500 characters is required' using errcode = '22023';
  end if;
  if exists (select 1 from public.deactivated_accounts where user_id = p_user) then
    return;
  end if;
  insert into public.deactivated_accounts (user_id, deactivated_by, reason) values (p_user, (select auth.uid()), btrim(p_reason));
  update auth.users set banned_until = 'infinity' where id = p_user;
  delete from auth.sessions where user_id = p_user;
  perform public.fc_admin_write_audit('user.deactivated', 'user', p_user::text, null, null, btrim(p_reason));
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_deactivate_user(p_user uuid, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_deactivate_user(p_user uuid, p_reason text) TO authenticated;

comment on function public.fc_accounts_deactivate_user(p_user uuid, p_reason text) is '
domain: accounts
primary_entity: user
purpose: Deactivate user
reads: deactivated_accounts
writes: auth.users
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_reactivate_user(p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.deactivate');
  if not exists (select 1 from public.deactivated_accounts where user_id = p_user) then
    return;
  end if;
  delete from public.deactivated_accounts where user_id = p_user;
  update auth.users set banned_until = null where id = p_user;
  perform public.fc_admin_write_audit('user.reactivated', 'user', p_user::text);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_reactivate_user(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_reactivate_user(p_user uuid) TO authenticated;

comment on function public.fc_accounts_reactivate_user(p_user uuid) is '
domain: accounts
primary_entity: user
purpose: Reactivate user
reads: deactivated_accounts
writes: deactivated_accounts, auth.users
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_email text;
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.delete');
  select email::text into v_email from auth.users where id = p_user;
  if p_email is null or lower(btrim(p_email)) is distinct from lower(v_email) then
    raise exception 'the e-mail typed does not match the account' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'a reason of 1 to 500 characters is required' using errcode = '22023';
  end if;
  perform public.fc_admin_write_audit(
    'user.deleted', 'user', p_user::text,
    jsonb_build_object('email', left(v_email, 1) || '***' || substr(v_email, position('@' in v_email))),
    null,
    btrim(p_reason)
  );
  perform public.fc_media_purge_avatar_media(p_user);
  delete from auth.users where id = p_user;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) TO authenticated;

comment on function public.fc_accounts_delete_user(p_user uuid, p_email text, p_reason text) is '
domain: accounts
primary_entity: user
purpose: Delete user
reads: auth.users
writes: auth.users
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_record_password_reset(p_user uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_email text;
begin
  perform public.fc_accounts_assert_manage_account(p_user, 'users.invite');
  select u.email::text into v_email from auth.users u where u.id = p_user;
  if exists (select 1 from public.deactivated_accounts where user_id = p_user) then
    raise exception 'a deactivated account cannot receive a reset e-mail' using errcode = '23514';
  end if;
  perform public.fc_admin_write_audit('user.password_reset_requested', 'user', p_user::text);
  return v_email;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_record_password_reset(p_user uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_record_password_reset(p_user uuid) TO authenticated;

comment on function public.fc_accounts_record_password_reset(p_user uuid) is '
domain: accounts
primary_entity: password_reset
purpose: Record password reset
reads: auth.users, deactivated_accounts
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.fc_accounts_check_actor_permission(p_actor, 'users.invite') then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if (select count(*) from public.admin_audit_logs l where l.actor_id = p_actor and l.action = 'user.invited' and l.occurred_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many invitations in the last hour' using errcode = '53400';
  end if;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_accounts_check_admin_invite(p_actor uuid) TO service_role;

comment on function public.fc_accounts_check_admin_invite(p_actor uuid) is '
domain: accounts
primary_entity: admin_invite
purpose: Check admin invite
reads: user_roles, admin_audit_logs
writes: none
access: service_role
sync_impact: none
';

