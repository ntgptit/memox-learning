-- Every minute, fc_stories_dispatch_edition_publish calls the media Edge Function when a chapter edition waits to be published
-- (docs/product/features/stories-editions.md, section 6.1). Only where pg_cron is enabled; it sends nothing until the Vault holds
-- story_editions_publish_url, story_editions_publish_secret and story_editions_publish_jwt (docs/runbooks/media-r2.md).
-- Rollback plan: select cron.unschedule('dispatch-story-edition-publish').
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dispatch-story-edition-publish', '* * * * *', 'select public.fc_stories_dispatch_edition_publish()');
  end if;
end;
$$;
