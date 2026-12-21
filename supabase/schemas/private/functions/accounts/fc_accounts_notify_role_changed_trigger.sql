CREATE OR REPLACE FUNCTION private.fc_accounts_notify_role_changed_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_actor uuid := (select auth.uid());
  v_user uuid := coalesce(new.user_id, old.user_id);
  v_role text := coalesce(new.role_code, old.role_code);
begin
  if tg_op = 'INSERT' and (new.granted_by is null or new.granted_by = new.user_id) then
    return null;
  end if;
  if tg_op = 'DELETE' and (v_actor is null or v_actor = old.user_id or not exists (select 1 from auth.users u where u.id = old.user_id)) then
    return null;
  end if;
  perform public.fc_notifications_create_notification(v_user, 'account.role_changed',
    jsonb_build_object('role', v_role, 'change', case when tg_op = 'INSERT' then 'granted' else 'revoked' end));
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_accounts_notify_role_changed_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_accounts_notify_role_changed_trigger() is '
domain: accounts
primary_entity: role_changed
purpose: Trigger: notify role changed
reads: auth.users
writes: none
access: trigger
sync_impact: none
';
