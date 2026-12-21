-- Push to a closed app (docs/product/features/notifications.md N8, owner's go-ahead 2026-11-26): one row per device the signed-in user enabled push on.
-- kind android_fcm: token is the FCM registration token. kind web_push: token is the push endpoint and keys holds {p256dh, auth}.
-- Server-only: RLS on with no policy, so the app reaches it only through the two RPCs below; the push Edge Function reads it with the service role.
-- Not synced (outside the publication and sync config). Rollback: drop the two functions and the table.

CREATE TABLE public.push_devices (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('android_fcm', 'web_push')),
  token text NOT NULL CHECK (length(token) BETWEEN 20 AND 2048),
  keys jsonb,
  created_at timestamptz DEFAULT now() NOT NULL,
  last_seen_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE (kind, token),
  CHECK ((kind = 'web_push') = (keys IS NOT NULL)),
  -- The push function calls a web_push token as a URL, so a registered endpoint must be a known push service over https with no
  -- userinfo or port (the host is followed straight by "/"). The function checks the same list again before every send (SSRF).
  CHECK (kind <> 'web_push' OR token ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/')
);

CREATE INDEX push_devices_user_idx ON public.push_devices (user_id);

ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_devices FROM anon, authenticated;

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
