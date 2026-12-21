-- Every minute, fc_srs_dispatch_reminders calls the srs-reminders Edge Function when a schedule has work (M41, design section 3.3.2).
-- Only where pg_cron is enabled; it sends nothing until the Vault holds srs_reminders_webhook_secret and srs_reminders_function_url
-- (docs/runbooks/push-notifications.md). Rollback plan: select cron.unschedule('dispatch-srs-reminders').
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dispatch-srs-reminders', '* * * * *', 'select public.fc_srs_dispatch_reminders()');
  end if;
end;
$$;
