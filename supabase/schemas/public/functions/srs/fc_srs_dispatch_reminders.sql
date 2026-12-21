CREATE OR REPLACE FUNCTION public.fc_srs_dispatch_reminders() RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_secret text;
  v_url text;
begin
  -- Runs every minute from pg_cron. It reads the two partial indexes only and calls the srs-reminders Edge Function once
  -- when a schedule has work, so the function runs at most once a minute whatever the number of learners (design 3.3.2).
  if not exists (
       select 1 from public.srs_reminder_schedules s
        where s.needs_recompute and (s.active_until is null or s.active_until <= now()) and (s.leased_until is null or s.leased_until < now()))
     and not exists (
       select 1 from public.srs_reminder_schedules s
        where s.next_reminder_at <= now() and (s.active_until is null or s.active_until <= now()) and (s.leased_until is null or s.leased_until < now())) then
    return false;
  end if;
  -- Without pg_net or either Vault secret nothing is sent: a copy of the database never calls another project's function.
  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'srs_reminders_webhook_secret';
    if v_secret is null then
      return false;
    end if;
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'srs_reminders_function_url';
    if v_url is null then
      return false;
    end if;
    execute 'select net.http_post(url := $1, headers := $2, body := $3)'
      using v_url,
            jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
            jsonb_build_object('source', 'cron');
  exception when others then
    raise warning 'srs reminders dispatch failed: %', sqlerrm;
    return false;
  end;
  return true;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_srs_dispatch_reminders() FROM PUBLIC, anon, authenticated;

comment on function public.fc_srs_dispatch_reminders() is '
domain: srs
primary_entity: reminder_schedule
purpose: Cron job (every minute): when a reminder schedule has work, call the srs-reminders Edge Function once (pg_net) with the secret kept in the Vault; else do nothing
reads: srs_reminder_schedules, vault.decrypted_secrets
writes: net.http_request_queue
access: cron
sync_impact: none
';
