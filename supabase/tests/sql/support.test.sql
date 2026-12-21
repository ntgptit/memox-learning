-- Support chat, server side (WBS-SUP-BE-001, BE-002, QA-001; docs/product/features/support-chat.md SUP-01..SUP-09, SUP-14, SUP-16,
-- AC-S01, AC-S02, AC-S03 (server), AC-S04, AC-S05 (server), AC-S06 (server), AC-S08 (notification payload)). Run by scripts/test-db.sh with every migration applied.
--   ...b1 user A  ...b2 user B  ...b3 admin (agent)  ...b4 editor (not an agent)

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_error(stmt text, state text) returns void language plpgsql as $$
declare got text;
begin
  begin
    execute stmt;
  exception when others then
    got := sqlstate;
  end;
  if got is distinct from state then
    raise exception 'expected SQLSTATE % but got % for: %', state, coalesce(got, 'success'), stmt;
  end if;
end;
$$;
grant execute on function t.expect_error(text, text) to public;
create function t.as_user(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, true) $$;
grant execute on function t.as_user(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000b1', 'alice@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'bob@example.test'),
  ('00000000-0000-4000-8000-0000000000b3', 'agent@example.test'),
  ('00000000-0000-4000-8000-0000000000b4', 'editor@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000b3', 'admin'),
  ('00000000-0000-4000-8000-0000000000b4', 'editor');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000b1', 'Alice'),
  ('00000000-0000-4000-8000-0000000000b3', 'Mai (support)');

-- 1. The chat is off until the owner switches it on (SP003); nothing is created while it is off.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b1');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000c1', 'hello')$q$, 'SP003');
reset role;
do $$ begin
  assert (select count(*) from public.support_conversations) = 0, 'a refused first message creates no conversation';
  update public.app_settings set value = 'true'::jsonb where key = 'support.enabled';
end $$;

-- 2. Sending: only a signed-in caller; text of 1 to 2000 characters after trimming (SUP-06).
set local role authenticated;
select t.as_user('');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000c1', 'hello')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000b1');
select t.expect_error($q$select public.fc_support_send_message(null, 'hello')$q$, '22023');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000c1', E'  \n ')$q$, '22023');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000c1', repeat('x', 2001))$q$, '22023');

-- 3. The first message creates the conversation, trims the text and adds the "received" marker (SUP-16); a retry with the same id changes nothing (AC-S03).
do $$
declare r jsonb;
begin
  r := public.fc_support_send_message('00000000-0000-4000-8000-0000000000c1', '  hello team  ');
  assert r -> 'message' ->> 'body' = 'hello team', 'the text is trimmed';
  assert r ->> 'status' = 'open' and (r ->> 'duplicate')::boolean = false, 'a new message opens the conversation';
  assert not (r -> 'message' ? 'sender_id') and not (r -> 'message' ? 'hidden_reason'), 'the answer never carries the agent-side columns';
  r := public.fc_support_send_message('00000000-0000-4000-8000-0000000000c1', 'hello team, again');
  assert (r ->> 'duplicate')::boolean = true and r -> 'message' ->> 'body' = 'hello team', 'the same id returns the saved row, not a new one';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.support_conversations where user_id = '00000000-0000-4000-8000-0000000000b1') = 1, 'one conversation per user (SUP-01)';
  assert (select count(*) from public.support_messages where sender_kind = 'user') = 1, 'the retry did not add a message';
  assert (select count(*) from public.support_messages where system_event = 'received') = 1, 'one "received" marker for the first message';
  assert (select m.created_at from public.support_messages m where sender_kind = 'user')
       < (select m.created_at from public.support_messages m where system_event = 'received'), 'the marker comes after the message';
end $$;

-- 4. An id that belongs to someone else is refused, not returned (SUP-05).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b2');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000c1', 'steal')$q$, '42501');

-- 5. Nobody writes the tables directly, and the owner reads only their own rows without the agent-side columns (AC-S01, AC-S02).
select t.expect_error($q$insert into public.support_conversations (user_id) values ('00000000-0000-4000-8000-0000000000b2')$q$, '42501');
select t.expect_error($q$insert into public.support_messages (id, conversation_id, user_id, sender_kind, body) values (gen_random_uuid(), gen_random_uuid(), '00000000-0000-4000-8000-0000000000b2', 'user', 'x')$q$, '42501');
select t.expect_error($q$update public.support_conversations set status = 'closed'$q$, '42501');
select t.expect_error($q$delete from public.support_messages$q$, '42501');
select t.expect_error($q$select sender_id from public.support_messages$q$, '42501');
select t.expect_error($q$select hidden_reason from public.support_messages$q$, '42501');
do $$ begin
  assert (select count(*) from public.support_conversations) = 0, 'B sees no conversation of A';
  assert (select count(*) from public.support_messages) = 0, 'B sees no message of A';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000b1');
do $$ begin
  assert (select count(*) from public.support_conversations) = 1 and (select count(*) from public.support_messages) = 2, 'A reads the own conversation and messages (the message and the marker)';
end $$;
reset role;

-- 6. Only agents list the inbox, reply, mark and close; the caller outside the team and a stranger are refused (AC-S02).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b4');
select t.expect_error($q$select public.fc_support_list_conversations()$q$, '42501');
select t.expect_error($q$select public.fc_support_create_reply('00000000-0000-4000-8000-0000000000b1', gen_random_uuid(), 'hi')$q$, '42501');
select t.expect_error($q$select public.fc_support_mark_read((select id from public.support_conversations limit 1))$q$, '42501');
select t.expect_error($q$select public.fc_support_set_status(gen_random_uuid(), 'closed')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000b2');
select t.expect_error($q$select public.fc_support_list_messages((select id from public.support_conversations where user_id = '00000000-0000-4000-8000-0000000000b1'))$q$, 'P0002');
reset role;
do $$
declare v_conv uuid := (select id from public.support_conversations where user_id = '00000000-0000-4000-8000-0000000000b1');
begin
  set local role authenticated;
  perform t.as_user('00000000-0000-4000-8000-0000000000b2');
  perform t.expect_error(format($q$select public.fc_support_list_messages(%L)$q$, v_conv), 'P0002');
  perform t.as_user('00000000-0000-4000-8000-0000000000b1');
  assert jsonb_array_length(public.fc_support_list_messages(v_conv)) = 2, 'the owner lists the own conversation';
  reset role;
end $$;

-- 7. An agent answers: the conversation waits for the user, a notification with only the conversation id is created and merges while unread (SUP-08, SUP-09, AC-S04, AC-S08).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b3');
select t.expect_error($q$select public.fc_support_create_reply('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000c2', E' \n')$q$, '22023');
select t.expect_error($q$select public.fc_support_create_reply(gen_random_uuid(), gen_random_uuid(), 'hi')$q$, 'P0002');
select t.expect_error($q$select public.fc_support_create_reply('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000c1', 'hi')$q$, '42501');
do $$
declare r jsonb;
begin
  r := public.fc_support_create_reply('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000c2', 'Hello Alice');
  assert r -> 'message' ->> 'sender_name' = 'Mai (support)', 'the agent display name is kept on the message';
  r := public.fc_support_create_reply('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000c2', 'Hello Alice again');
  assert (r ->> 'duplicate')::boolean, 'a reply sent twice with the same id is saved once';
  perform public.fc_support_create_reply('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000c3', 'Any news?');
end $$;
reset role;
do $$ begin
  assert (select status from public.support_conversations) = 'waiting_user' and (select last_message_by from public.support_conversations) = 'agent', 'an answer puts the conversation to waiting_user';
  assert (select count(*) from public.notifications where kind = 'support.reply' and recipient_id = '00000000-0000-4000-8000-0000000000b1') = 1, 'two answers, one merged notification';
  assert (select count from public.notifications where kind = 'support.reply') = 2, 'the notification counts both answers';
  assert (select category from public.notifications where kind = 'support.reply') = 'support' and (select counts_badge and not actionable from public.notifications where kind = 'support.reply'), 'support.reply counts for the badge and needs no action';
  assert (select array_agg(k order by k) from public.notifications n, jsonb_object_keys(n.payload) k where n.kind = 'support.reply') = array['conversation_id'], 'the payload names the conversation only, never the text (AC-S08)';
  assert (select ref_kind from public.notifications where kind = 'support.reply') = 'support_conversation', 'the notification points at the conversation';
end $$;

-- 8. The category can be switched off for other kinds but support.reply is mandatory (SUP-09, NTF-09).
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000b2', 'notifications.categories', '{"support": false}'::jsonb);
do $$ begin
  assert (select public.fc_notifications_create_notification('00000000-0000-4000-8000-0000000000b2', 'support.reply', '{}'::jsonb)) is not null, 'a mandatory kind is created even when the category is off';
  delete from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000b2';
end $$;

-- 9. The user answers again: the conversation is open, and no second "received" marker appears (SUP-16).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000c4', 'Thanks, one more thing');
reset role;
do $$ begin
  assert (select status from public.support_conversations) = 'open' and (select last_message_by from public.support_conversations) = 'user', 'a user message puts the conversation back to open';
  assert (select count(*) from public.support_messages where system_event = 'received') = 1, 'the marker is only for the first message of a new or reopened conversation';
end $$;

-- 10. Closing and reopening: a marker each time; a message into a closed conversation reopens it (SUP-08, SUP-15, SUP-16).
select set_config('t.conv', (select id::text from public.support_conversations), false);  -- the agent has no row-level access: read the id as the owner of the database
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b3');
select t.expect_error($q$select public.fc_support_set_status(current_setting('t.conv')::uuid, 'waiting_user')$q$, '22023');
select t.expect_error($q$select public.fc_support_set_status(gen_random_uuid(), 'closed')$q$, 'P0002');
do $$
declare v_conv uuid := current_setting('t.conv')::uuid;
begin
  assert public.fc_support_set_status(v_conv, 'closed') = 'closed';
  assert public.fc_support_set_status(v_conv, 'closed') = 'closed', 'closing a closed conversation changes nothing';
end $$;
reset role;
do $$ begin
  assert (select status from public.support_conversations) = 'closed' and (select closed_at from public.support_conversations) is not null, 'closed has a closing time';
  assert (select count(*) from public.support_messages where system_event = 'closed') = 1, 'one closing marker';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000c5', 'Me again');
reset role;
do $$ begin
  assert (select status from public.support_conversations) = 'open' and (select closed_at from public.support_conversations) is null, 'a message reopens the conversation';
  assert (select count(*) from public.support_messages where system_event = 'reopened') = 1 and (select count(*) from public.support_messages where system_event = 'received') = 2, 'a reopened conversation gets a reopened and a received marker';
end $$;

-- 11. Read marks only move forward and never past the server clock (SUP-07, AC-S05).
do $$
declare
  v_reply timestamptz := (select created_at from public.support_messages where id = '00000000-0000-4000-8000-0000000000c3');
  v_conv uuid := (select id from public.support_conversations);
begin
  set local role authenticated;
  perform t.as_user('00000000-0000-4000-8000-0000000000b1');
  perform public.fc_support_apply_marks(jsonb_build_array(jsonb_build_object('op', 'read', 'through', v_reply)));
  reset role;
  assert (select user_read_at from public.support_conversations) = v_reply, 'the mark moves the read time to the message time';
  set local role authenticated;
  perform public.fc_support_apply_marks(jsonb_build_array(jsonb_build_object('op', 'read', 'through', v_reply - interval '1 day')));
  reset role;
  assert (select user_read_at from public.support_conversations) = v_reply, 'an older mark does not move it back';
  set local role authenticated;
  perform public.fc_support_apply_marks('[{"op":"read","through":"2999-01-01T00:00:00Z"},{"op":"read","through":"not a time"},{"op":"other"}]');
  reset role;
  assert (select user_read_at from public.support_conversations) <= clock_timestamp() and (select user_read_at from public.support_conversations) > v_reply, 'a time in the future is cut to now; broken marks are ignored';
  set local role authenticated;
  perform t.expect_error($q$select public.fc_support_apply_marks('{"op":"read"}')$q$, '22023');
  perform t.expect_error($q$select public.fc_support_apply_marks(null)$q$, '22023');
  perform t.expect_error($q$select public.fc_support_apply_marks((select jsonb_agg(jsonb_build_object('op', 'read')) from generate_series(1, 101)))$q$, '22023');
  perform t.as_user('00000000-0000-4000-8000-0000000000b2');
  perform public.fc_support_apply_marks(jsonb_build_array(jsonb_build_object('op', 'read', 'through', now())));
  reset role;
  assert (select user_read_at from public.support_conversations) <= clock_timestamp(), 'B has no conversation; marking changes nothing of A';
  -- The agent side: read up to the newest message.
  set local role authenticated;
  perform t.as_user('00000000-0000-4000-8000-0000000000b3');
  perform public.fc_support_mark_read(v_conv);
  reset role;
  assert (select agent_read_at = last_message_at from public.support_conversations), 'the agent read mark reaches the newest message';
end $$;

-- 12. Limits per minute and per day, and blocking (SP002, SP001; SUP-06, SUP-14, AC-S06).
update public.app_settings set value = '4'::jsonb where key = 'support.rate_per_minute';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000d1', 'one more');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000d2', 'too many')$q$, 'SP002');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000d1', 'one more');  -- a retry of a saved message is still fine
reset role;
update public.app_settings set value = '20'::jsonb where key = 'support.rate_per_minute';
update public.app_settings set value = '1'::jsonb where key = 'support.rate_per_day';
set local role authenticated;
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000d3', 'daily limit')$q$, 'SP002');
reset role;
update public.app_settings set value = '200'::jsonb where key = 'support.rate_per_day';
update public.support_conversations set blocked_until = now() + interval '1 hour';
set local role authenticated;
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000d4', 'blocked')$q$, 'SP001');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000d1', 'one more');  -- a message saved before the block is not an error
reset role;
update public.support_conversations set blocked_until = now() - interval '1 minute';
set local role authenticated;
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000d4', 'block is over');
reset role;

-- 13. The agent inbox: newest first, filter, search, masked e-mail, unread count, preview (BE-001).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000b3');
select t.expect_error($q$select public.fc_support_list_conversations('nonsense')$q$, '22023');
select t.expect_error($q$select public.fc_support_list_conversations(null, repeat('x', 101))$q$, '22023');
do $$
declare r jsonb := public.fc_support_list_conversations();
begin
  assert jsonb_array_length(r) = 1, 'one conversation listed';
  assert r -> 0 ->> 'display_name' = 'Alice' and r -> 0 ->> 'email_masked' = 'a***@example.test', 'name shown and the e-mail masked';
  assert (r -> 0 ->> 'unread_count')::int >= 1 and r -> 0 ->> 'preview' is not null, 'unread count and preview are given';
  assert jsonb_array_length(public.fc_support_list_conversations('open')) = 1 and jsonb_array_length(public.fc_support_list_conversations('closed')) = 0, 'filter by status';
  assert jsonb_array_length(public.fc_support_list_conversations(null, 'ALICE')) = 1 and jsonb_array_length(public.fc_support_list_conversations(null, 'bob')) = 0, 'search by name or e-mail, any case';
  assert jsonb_array_length(public.fc_support_list_conversations(null, '%')) = 0, 'a percent sign is searched as text, not as a wildcard';
  assert jsonb_array_length(public.fc_support_list_conversations(null, null, now() - interval '1 day')) = 0, 'paging by time';
  assert not (r -> 0 ? 'email'), 'the full e-mail is never given';
end $$;
reset role;

-- 14. Messages for the two sides: the agent sees everything, the owner neither the agent id nor the hiding reason, and no text of a hidden answer (SUP-04, C7).
update public.support_messages set hidden_at = now(), hidden_reason = 'abusive' where id = '00000000-0000-4000-8000-0000000000c3';
update public.support_messages set hidden_at = now(), hidden_reason = 'spam' where id = '00000000-0000-4000-8000-0000000000c4';
do $$
declare
  v_conv uuid := (select id from public.support_conversations);
  r jsonb;
begin
  set local role authenticated;
  perform t.as_user('00000000-0000-4000-8000-0000000000b3');
  r := public.fc_support_list_messages(v_conv, null, 100);
  assert (select count(*) from jsonb_array_elements(r) e where e ? 'sender_id' and e ? 'hidden_reason') = jsonb_array_length(r), 'the agent sees the agent-side columns';
  assert (select e ->> 'hidden_reason' from jsonb_array_elements(r) e where e ->> 'id' = '00000000-0000-4000-8000-0000000000c3') = 'abusive', 'and the reason';
  assert (select (e ->> 'created_at')::timestamptz from jsonb_array_elements(r) e limit 1) >= (select (e ->> 'created_at')::timestamptz from jsonb_array_elements(r) e offset 1 limit 1), 'newest first';
  assert jsonb_array_length(public.fc_support_list_messages(v_conv, null, 2)) = 2, 'the page size is respected';
  perform t.as_user('00000000-0000-4000-8000-0000000000b1');
  r := public.fc_support_list_messages(v_conv, null, 100);
  assert (select count(*) from jsonb_array_elements(r) e where e ? 'sender_id' or e ? 'hidden_reason') = 0, 'the owner never gets the agent id or the reason';
  assert (select e -> 'body' from jsonb_array_elements(r) e where e ->> 'id' = '00000000-0000-4000-8000-0000000000c3') = 'null'::jsonb, 'the text of a hidden answer is withheld';
  assert (select e ->> 'body' from jsonb_array_elements(r) e where e ->> 'id' = '00000000-0000-4000-8000-0000000000c4') = 'Thanks, one more thing', 'the owner still reads the own hidden message';
  reset role;
end $$;

-- 15. The dashboard counts the conversations waiting for the team (BE-002).
do $$ begin
  set local role authenticated;
  perform t.as_user('00000000-0000-4000-8000-0000000000b3');
  assert (public.fc_admin_get_dashboard_stats() ->> 'support_waiting')::int = 1, 'one open conversation is waiting';
  reset role;
end $$;

-- 16. The tables keep their own rules even for the owner of the database (SUP-01, kind and content).
select t.expect_error($q$insert into public.support_messages (id, conversation_id, user_id, sender_kind, body) values (gen_random_uuid(), (select id from public.support_conversations), '00000000-0000-4000-8000-0000000000b2', 'user', 'x')$q$, '23503');
select t.expect_error($q$insert into public.support_messages (id, conversation_id, user_id, sender_kind, body, system_event) values (gen_random_uuid(), (select id from public.support_conversations), '00000000-0000-4000-8000-0000000000b1', 'system', 'text', 'closed')$q$, '23514');
select t.expect_error($q$insert into public.support_messages (id, conversation_id, user_id, sender_kind) values (gen_random_uuid(), (select id from public.support_conversations), '00000000-0000-4000-8000-0000000000b1', 'user')$q$, '23514');
select t.expect_error($q$insert into public.support_conversations (user_id) values ('00000000-0000-4000-8000-0000000000b1')$q$, '23505');
select t.expect_error($q$update public.support_conversations set status = 'closed', closed_at = null$q$, '23514');

-- 17. Deleting the account deletes the conversation (SUP-11).
delete from auth.users where id = '00000000-0000-4000-8000-0000000000b1';
do $$ begin
  assert (select count(*) from public.support_conversations) = 0 and (select count(*) from public.support_messages) = 0, 'the conversation goes with the account';
end $$;

rollback;
