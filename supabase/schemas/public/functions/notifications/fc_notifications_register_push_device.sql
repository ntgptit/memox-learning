CREATE OR REPLACE FUNCTION public.fc_notifications_register_push_device(p_kind text, p_token text, p_keys jsonb DEFAULT NULL::jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- A device belongs to whoever registered it last: a phone handed to someone else stops pushing to the previous account.
  insert into public.push_devices (user_id, kind, token, keys)
  values (auth.uid(), p_kind, p_token, p_keys)
  on conflict (kind, token) do update set user_id = excluded.user_id, keys = excluded.keys, last_seen_at = now();
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_register_push_device(p_kind text, p_token text, p_keys jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fc_notifications_register_push_device(p_kind text, p_token text, p_keys jsonb) TO authenticated;

comment on function public.fc_notifications_register_push_device(p_kind text, p_token text, p_keys jsonb) is '
domain: notifications
primary_entity: push_device
purpose: Register this device (Android FCM token or Web Push subscription) for push
reads: none
writes: push_devices
access: authenticated
sync_impact: none
';
