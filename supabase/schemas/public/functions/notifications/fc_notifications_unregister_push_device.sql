CREATE OR REPLACE FUNCTION public.fc_notifications_unregister_push_device(p_kind text, p_token text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from public.push_devices where user_id = auth.uid() and kind = p_kind and token = p_token;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_notifications_unregister_push_device(p_kind text, p_token text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fc_notifications_unregister_push_device(p_kind text, p_token text) TO authenticated;

comment on function public.fc_notifications_unregister_push_device(p_kind text, p_token text) is '
domain: notifications
primary_entity: push_device
purpose: Stop pushing to this device for the signed-in user
reads: none
writes: push_devices
access: authenticated
sync_impact: none
';
