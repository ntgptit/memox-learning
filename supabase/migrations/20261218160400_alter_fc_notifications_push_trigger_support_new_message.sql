-- Support chat §7.5 (SUP-20): support.new_message is pushed like support.reply.
-- Rollback plan: re-apply supabase/migrations/20261218120000_alter_fc_notifications_push_trigger_url.sql (function body only).

-- Only the kinds the push function sends (supabase/functions/push/core/messages.ts); it checks the list again.
-- A push that cannot be sent must never undo the notification it announces. Without pg_net, the secret or the function URL in the Vault
-- nothing is sent: there is no fallback URL, so a copy of the database never calls another project's function.
CREATE OR REPLACE FUNCTION private.fc_notifications_push_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_secret text;
  v_url text;
begin
  if new.kind <> all (array['support.reply', 'support.new_message']) then
    return null;
  end if;
  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'push_webhook_secret';
    if v_secret is null then
      return null;
    end if;
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'push_function_url';
    if v_url is null then
      return null;
    end if;
    execute 'select net.http_post(url := $1, headers := $2, body := $3)'
      using v_url,
            jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
            jsonb_build_object('type', 'INSERT', 'table', 'notifications', 'record', jsonb_build_object('recipient_id', new.recipient_id, 'kind', new.kind));
  exception when others then
    raise warning 'push webhook failed: %', sqlerrm;
  end;
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_notifications_push_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_notifications_push_trigger() is '
domain: notifications
primary_entity: push
purpose: Trigger: after a notification of a pushed kind is inserted, or merged after 10 quiet minutes, call the push Edge Function (pg_net) with the shared secret kept in the Vault; never fails the write
reads: vault.decrypted_secrets
writes: net.http_request_queue
access: trigger
sync_impact: none
';
