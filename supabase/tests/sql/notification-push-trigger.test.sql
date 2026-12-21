-- Push webhook trigger (M40, BUG-22): private.fc_notifications_push_trigger posts to the push Edge Function only with both Vault secrets.
-- Without push_function_url it sends nothing, so a copy of the database never calls the production function.
-- Vault and pg_net are not installed in the test database: this file stubs both inside its transaction. Run by scripts/test-db.sh.

begin;

create schema vault;
create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
create schema net;
create table net.http_request_queue (id bigserial primary key, url text, headers jsonb, body jsonb);
create function net.http_post(url text, headers jsonb, body jsonb) returns bigint language sql as $$
  insert into net.http_request_queue (url, headers, body) values (url, headers, body) returning id
$$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000091', 'a@example.test');

create function pg_temp.notify(p_id text, p_kind text) returns void language sql as $$
  insert into public.notifications (id, recipient_id, category, kind, actionable, counts_badge)
  values (p_id::uuid, '00000000-0000-4000-8000-000000000091', 'support', p_kind, false, true)
$$;

-- 1. A secret without the function URL: nothing is queued (no fallback to a hard-coded project).
insert into vault.decrypted_secrets values ('push_webhook_secret', 'secret-1');
select pg_temp.notify('00000000-0000-4000-8000-0000000000a1', 'support.reply');
do $$ begin
  assert (select count(*) from net.http_request_queue) = 0, 'no URL in the Vault must queue nothing';
end $$;

-- 2. Both secrets: one request to that URL with the shared secret; a kind that is not pushed queues nothing.
insert into vault.decrypted_secrets values ('push_function_url', 'https://example.test/functions/v1/push');
select pg_temp.notify('00000000-0000-4000-8000-0000000000a2', 'support.reply');
select pg_temp.notify('00000000-0000-4000-8000-0000000000a3', 'class.assignment_new');
do $$ begin
  assert (select count(*) from net.http_request_queue) = 1, 'one request for the pushed kind only';
  assert (select url from net.http_request_queue) = 'https://example.test/functions/v1/push', 'the URL comes from the Vault';
  assert (select headers ->> 'Authorization' from net.http_request_queue) = 'Bearer secret-1', 'the shared secret is the bearer token';
end $$;

-- 3. BUG-03 (M40): a support reply merged into an unread notification pushes again only after 10 quiet minutes.
truncate net.http_request_queue;
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'support.reply', '{}'::jsonb, null, null, 'support:c1');
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'support.reply', '{}'::jsonb, null, null, 'support:c1');
do $$ begin
  assert (select count from public.notifications where dedupe_key = 'support:c1') = 2, 'the second reply is merged';
  assert (select count(*) from net.http_request_queue) = 1, 'a reply merged within 10 minutes of the last one sends no second push';
end $$;

update public.notifications set updated_at = now() - interval '11 minutes' where dedupe_key = 'support:c1';
do $$ begin
  assert (select count(*) from net.http_request_queue) = 1, 'an update that does not merge a reply sends nothing';
end $$;
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'support.reply', '{}'::jsonb, null, null, 'support:c1');
do $$ begin
  assert (select count(*) from net.http_request_queue) = 2, 'a reply merged after 10 quiet minutes pushes again';
  assert (select body -> 'record' ->> 'kind' from net.http_request_queue order by id desc limit 1) = 'support.reply', 'the push names the kind';
end $$;
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'support.reply', '{}'::jsonb, null, null, 'support:c1');
do $$ begin
  assert (select count(*) from net.http_request_queue) = 2, 'the next merge right after that push sends nothing';
end $$;

-- 4. A merged kind that is not pushed never pushes, however long the notification waited.
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'story.new_chapter', '{}'::jsonb, null, null, 'story:s1');
update public.notifications set updated_at = now() - interval '11 minutes' where dedupe_key = 'story:s1';
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'story.new_chapter', '{}'::jsonb, null, null, 'story:s1');
do $$ begin
  assert (select count from public.notifications where dedupe_key = 'story:s1') = 2, 'the chapter notification is merged';
  assert (select count(*) from net.http_request_queue) = 2, 'a kind that is not pushed queues nothing on merge';
end $$;

rollback;
