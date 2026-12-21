-- Push webhook inside the database (replaces the Dashboard "Database Webhook" of docs/runbooks/push-notifications.md): after a notification of a pushed
-- kind is inserted, private.fc_notifications_push_trigger calls the push Edge Function through pg_net. The shared secret (the same value as the function's
-- PUSH_WEBHOOK_SECRET) lives in the Vault under the name push_webhook_secret; without it nothing is sent. Optional Vault entry push_function_url overrides the URL.
-- Definition: supabase/schemas/private/functions/notifications/fc_notifications_push_trigger.sql.
-- Rollback plan: drop trigger trg_notifications__after_insert_push on public.notifications; drop function private.fc_notifications_push_trigger().
do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net is not available here: the push trigger will send nothing (%).', sqlerrm;
end;
$$;

CREATE OR REPLACE FUNCTION private.fc_notifications_push_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_secret text;
  v_url text;
begin
  if new.kind <> all (array['support.reply']) then
    return null;
  end if;
  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'push_webhook_secret';
    if v_secret is null then
      return null;
    end if;
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'push_function_url';
    execute 'select net.http_post(url := $1, headers := $2, body := $3)'
      using coalesce(v_url, 'https://zrzibcjffwozemjlmdcp.supabase.co/functions/v1/push'),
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
purpose: Trigger: after a notification of a pushed kind is inserted, call the push Edge Function (pg_net) with the shared secret kept in the Vault; never fails the insert
reads: vault.decrypted_secrets
writes: net.http_request_queue
access: trigger
sync_impact: none
';

CREATE TRIGGER trg_notifications__after_insert_push AFTER INSERT ON public.notifications
    FOR EACH ROW EXECUTE FUNCTION private.fc_notifications_push_trigger();
