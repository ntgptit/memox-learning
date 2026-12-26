-- The scheduler's side of publishing chapter editions (docs/product/features/stories-editions.md ED15, section 6.1): one call to
-- the media Edge Function while an edition waits. It sends nothing until the Vault holds story_editions_publish_url,
-- story_editions_publish_secret and story_editions_publish_jwt (docs/runbooks/media-r2.md).
-- Rollback plan: drop function public.fc_stories_dispatch_edition_publish().

CREATE OR REPLACE FUNCTION public.fc_stories_dispatch_edition_publish() RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_url text;
  v_secret text;
  v_jwt text;
begin
  -- Runs every minute from pg_cron. It reads the partial index of waiting editions only and calls the media Edge Function once
  -- when a document waits to be published (ED15, section 6.1); the function publishes within its own budget and the next minute
  -- takes the rest.
  if not exists (select 1 from public.story_chapter_editions e where e.published_hash is distinct from e.content_hash) then
    return false;
  end if;
  -- Without pg_net or any of the three Vault secrets nothing is sent: a copy of the database never calls another project's
  -- function. The media function checks JWTs at the gateway, so the call carries a project JWT as well as the shared secret.
  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'story_editions_publish_url';
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'story_editions_publish_secret';
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_jwt using 'story_editions_publish_jwt';
    if v_url is null or v_secret is null or v_jwt is null then
      return false;
    end if;
    execute 'select net.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := $4)'
      using v_url,
            jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_jwt, 'x-cleanup-secret', v_secret),
            jsonb_build_object('action', 'publish-story-editions'),
            60000;
  exception when others then
    raise warning 'story edition publish dispatch failed: %', sqlerrm;
    return false;
  end;
  return true;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_dispatch_edition_publish() FROM PUBLIC, anon, authenticated;

comment on function public.fc_stories_dispatch_edition_publish() is '
domain: stories
primary_entity: story_chapter_edition
purpose: Cron job (every minute): when a chapter edition waits to be published, call the media Edge Function once (pg_net, action publish-story-editions) with the URL, shared secret and gateway JWT kept in the Vault; else do nothing
reads: story_chapter_editions, vault.decrypted_secrets
writes: net.http_request_queue
access: cron
sync_impact: none
';
