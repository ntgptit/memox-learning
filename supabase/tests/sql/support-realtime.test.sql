-- Support chat, Realtime (WBS-SUP-BE-003; docs/product/features/support-chat.md SUP-10, SUP-17, C12, C14, AC-S08, AC-S09). Run by scripts/test-db.sh with every
-- migration applied; realtime.send() and realtime.messages are the stand-ins of supabase/tests/sql/support/stub-supabase.sql.
--   ...e1 user  ...e2 agent (admin)  ...e3 editor (not an agent)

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
create function t.topic(name text) returns void language sql as $$ select set_config('realtime.topic', name, true) $$;
grant execute on function t.topic(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'user@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'agent@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'editor@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e2', 'admin'),
  ('00000000-0000-4000-8000-0000000000e3', 'editor');
update public.app_settings set value = 'true'::jsonb where key = 'support.enabled';

-- 1. A message of the user and one of an agent each announce themselves once, with ids and no text; the system markers do not (AC-S08).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f1', 'my secret text');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_support_create_reply('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000f2', 'agent secret text');
reset role;
do $$
declare v_conv uuid := (select id from public.support_conversations);
begin
  assert (select count(*) from realtime.messages where event = 'message') = 2, 'one signal per user or agent message (the "received" marker is silent)';
  assert (select count(*) from realtime.messages where topic = 'support:inbox' and private) = (select count(*) from realtime.messages), 'every signal is private and on support:inbox';
  assert (select array_agg(distinct k order by k) from realtime.messages m, jsonb_object_keys(m.payload) k where m.event = 'message') = array['conversation_id', 'message_id', 'sender_kind'], 'a message signal has ids and the kind only';
  assert not exists (select 1 from realtime.messages where payload::text ilike '%secret%'), 'no text of a message ever goes into a broadcast';
  assert (select payload ->> 'conversation_id' from realtime.messages where event = 'message' limit 1) = v_conv::text, 'the signal names the conversation';
  assert (select count(*) from realtime.messages where event = 'status') = 1, 'only a real change of status is announced: the answer moved open to waiting_user';
  assert (select payload ->> 'status' from realtime.messages where event = 'status') = 'waiting_user' and (select array_agg(k order by k) from realtime.messages m, jsonb_object_keys(m.payload) k where m.event = 'status') = array['conversation_id', 'status'], 'a status signal has the conversation and the status only';
end $$;

-- 2. Closing and reopening announce each change of status once; a message that leaves the status as it is announces only itself.
delete from realtime.messages;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
reset role;
select set_config('t.conv', (select id::text from public.support_conversations), false);
set local role authenticated;
select public.fc_support_set_status(current_setting('t.conv')::uuid, 'closed');
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f3', 'back again');
reset role;
select t.expect_count($q$select count(*) from realtime.messages where event = 'status' and payload ->> 'status' = 'closed'$q$, 1);
select t.expect_count($q$select count(*) from realtime.messages where event = 'status' and payload ->> 'status' = 'open'$q$, 1);
select t.expect_count($q$select count(*) from realtime.messages where event = 'message'$q$, 1);

-- 3. A broadcast that fails must not undo the message (AC-S09): the project's Realtime is down, the message is saved all the same.
select set_config('stub.realtime_fail', 'on', true);
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000f4', 'saved although realtime is down');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_support_create_reply('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000f5', 'so is this answer');
select public.fc_support_set_status(current_setting('t.conv')::uuid, 'closed');
reset role;
select set_config('stub.realtime_fail', 'off', true);
select t.expect_count($q$select count(*) from public.support_messages where id in ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000f5')$q$, 2);
select t.expect_count($q$select count(*) from public.support_conversations where status = 'closed'$q$, 1);

-- 4. Only the agents listen on the support channels, and only on the topics of the support (C14, AC-S08).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.topic('support:inbox');
select t.expect_count($q$select count(*) from realtime.messages$q$, (select count(*) from realtime.messages));
do $$ begin assert (select count(*) from realtime.messages) > 0, 'an agent hears the inbox channel'; end $$;
select t.topic('support:conv:00000000-0000-4000-8000-0000000000aa');
do $$ begin assert (select count(*) from realtime.messages) > 0, 'an agent may open the channel of one conversation'; end $$;
select t.topic('support:conv:not-a-uuid');
select t.expect_count($q$select count(*) from realtime.messages$q$, 0);
select t.topic('support:other');
select t.expect_count($q$select count(*) from realtime.messages$q$, 0);
select t.topic('');
select t.expect_count($q$select count(*) from realtime.messages$q$, 0);
select t.topic('support:inbox');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_count($q$select count(*) from realtime.messages$q$, 0);
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_count($q$select count(*) from realtime.messages$q$, 0);
select t.as_user('');
select t.expect_count($q$select count(*) from realtime.messages$q$, 0);

-- 5. The same rule for sending (Presence): an agent may, anyone else gets a row-level security error.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
insert into realtime.messages (topic, extension, payload, event) values ('support:inbox', 'presence', '{}', 'sync');
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$
declare got text;
begin
  begin
    insert into realtime.messages (topic, extension, payload, event) values ('support:inbox', 'presence', '{}', 'sync');
  exception when others then got := sqlstate;
  end;
  assert got = '42501', 'a user cannot send on the support channel (got ' || coalesce(got, 'success') || ')';
end $$;
reset role;

rollback;
