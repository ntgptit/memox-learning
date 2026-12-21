-- Daily job of the support chat: auto-close and delete (docs/product/features/support-chat.md section 4.4, SUP-11). Only where pg_cron is enabled
-- (Supabase: Database -> Extensions); without it the job is skipped and the other support rules are not affected. Rollback plan: select cron.unschedule('purge-support-conversations').
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-support-conversations', '37 3 * * *', 'select public.fc_support_purge_conversations()');
  end if;
end;
$$;
