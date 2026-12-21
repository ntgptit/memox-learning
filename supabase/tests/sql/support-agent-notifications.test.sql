-- New support messages notify the support agents (docs/product/features/support-chat.md section 7.5, SUP-18..SUP-22).
-- Run by scripts/test-db.sh with every migration applied.   ...e1 super admin   ...e2 admin   ...e3 editor   ...e4 user A   ...e5 user B

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_count(stmt text, want bigint) returns void language plpgsql as $$
declare got bigint;
begin
  execute stmt into got;
  if got is distinct from want then
    raise exception 'expected % but got % for: %', want, got, stmt;
  end if;
end;
$$;
grant execute on function t.expect_count(text, bigint) to public;
create function t.as_user(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, true) $$;
grant execute on function t.as_user(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'super@example.test'), ('00000000-0000-4000-8000-0000000000e2', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'editor@example.test'), ('00000000-0000-4000-8000-0000000000e4', 'alice@example.test'),
  ('00000000-0000-4000-8000-0000000000e5', 'bob@example.test');
select public.fc_accounts_grant_super_admin('super@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e2', 'admin'), ('00000000-0000-4000-8000-0000000000e3', 'editor');
update public.app_settings set value = 'true'::jsonb where key = 'support.enabled';
delete from public.notifications;

-- 1. A user's message notifies every agent (SUP-18): one unread row each, in the admin group, naming only the conversation (SUP-19).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f1', 'hello');
reset role;
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e4'
  where n.kind = 'support.new_message' and n.category = 'admin' and n.counts_badge and n.actionable and n.read_at is null and n.count = 1
    and n.payload = jsonb_build_object('conversation_id', c.id) and n.dedupe_key = 'support-agent:' || c.id::text
    and n.ref_kind = 'support_conversation' and n.ref_id = c.id
    and n.recipient_id in ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000e2')$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000e4')$q$, 0);

-- 2. The next message of the same conversation merges into the unread row; a retry of a saved id adds nothing (SUP-05).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f2', 'are you there?');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f2', 'are you there?');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'support.new_message' and count = 2$q$, 2);

-- 3. An agent who writes as a user (testing with one account) is not told about their own message; the other agent is.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f3', 'a test from the admin');
reset role;
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e2'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.recipient_id = '00000000-0000-4000-8000-0000000000e1'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e2'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.recipient_id = '00000000-0000-4000-8000-0000000000e2'$q$, 0);

-- 4. An agent who switched the admin group off gets no row (the kind is not mandatory).
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000e1', 'notifications.categories', '{"admin": false}'::jsonb);
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e5');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f4', 'hi from bob');
reset role;
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e5'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.recipient_id = '00000000-0000-4000-8000-0000000000e1'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e5'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.recipient_id = '00000000-0000-4000-8000-0000000000e2'$q$, 1);

-- 5. The inbox is shared (SUP-21): one agent reading a conversation marks its rows read for every agent, and no other conversation's.
select set_config('t.conversation_a', id::text, true) from public.support_conversations where user_id = '00000000-0000-4000-8000-0000000000e4';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_support_mark_read(current_setting('t.conversation_a')::uuid);
reset role;
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e4'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.read_at is null$q$, 0);
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e5'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.read_at is null$q$, 1);

-- 6. A reply by one agent marks the conversation's rows read for every agent too.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_support_create_reply('00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000f5', 'hello bob');
reset role;
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e5'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.read_at is null$q$, 0);

-- 7. After a row was read, the next message starts a new unread row.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f6', 'one more thing');
reset role;
select t.expect_count($q$select count(*) from public.notifications n join public.support_conversations c on c.user_id = '00000000-0000-4000-8000-0000000000e4'
  where n.kind = 'support.new_message' and n.ref_id = c.id and n.read_at is null and n.count = 1$q$, 1);

-- 8. The kind is pushed (SUP-20): the push trigger lets it through.
select t.expect_count($q$select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname = 'fc_notifications_push_trigger' and p.prosrc like '%support.new_message%'$q$, 1);

rollback;
