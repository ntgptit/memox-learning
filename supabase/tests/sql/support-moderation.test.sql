-- Support chat, moderation and housekeeping (WBS-SUP-BE-004; docs/product/features/support-chat.md SUP-10, SUP-11, SUP-14, sections 4.4 and 4.5, AC-S07).
-- Run by scripts/test-db.sh with every migration applied.
--   ...a1 user  ...a2 agent (admin)  ...a3 editor (not an agent)  ...a4 user without a conversation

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
  ('00000000-0000-4000-8000-0000000000a1', 'user@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'agent@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a4', 'quiet@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a2', 'admin'),
  ('00000000-0000-4000-8000-0000000000a3', 'editor');
update public.app_settings set value = 'true'::jsonb where key = 'support.enabled';

-- A conversation: a message of the user (...b1), an answer of the agent (...b2).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000b1', 'private words of the user');
select t.as_user('00000000-0000-4000-8000-0000000000a2');
select public.fc_support_create_reply('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2', 'private words of the agent');
reset role;
select set_config('t.conv', (select id::text from public.support_conversations), false);
select set_config('t.marker', (select id::text from public.support_messages where sender_kind = 'system' limit 1), false);

-- 1. Hiding a message: agents only, a reason is required, the marker of the system cannot be hidden (AC-S07).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a3');
select t.expect_error($q$select public.fc_support_hide_message('00000000-0000-4000-8000-0000000000b1', 'spam')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000a2');
select t.expect_error($q$select public.fc_support_hide_message('00000000-0000-4000-8000-0000000000b1', '  ')$q$, '22023');
select t.expect_error($q$select public.fc_support_hide_message('00000000-0000-4000-8000-0000000000b1', repeat('x', 501))$q$, '22023');
select t.expect_error($q$select public.fc_support_hide_message(gen_random_uuid(), 'spam')$q$, 'P0002');
select t.expect_error($q$select public.fc_support_hide_message(current_setting('t.marker')::uuid, 'spam')$q$, 'P0002');
select public.fc_support_hide_message('00000000-0000-4000-8000-0000000000b1', 'abusive');
select public.fc_support_hide_message('00000000-0000-4000-8000-0000000000b1', 'abusive again');
select public.fc_support_hide_message('00000000-0000-4000-8000-0000000000b2', 'wrong answer');
reset role;
do $$ begin
  assert (select hidden_reason from public.support_messages where id = '00000000-0000-4000-8000-0000000000b1') = 'abusive', 'hiding twice keeps the first reason';
  assert (select count(*) from public.admin_audit_logs where action = 'support.message_hidden') = 2, 'one audit row per message, none for the repeat';
  assert (select count(*) from public.admin_audit_logs where action = 'support.message_hidden' and actor_id = '00000000-0000-4000-8000-0000000000a2') = 2, 'the agent is the actor';
  assert (select reason from public.admin_audit_logs where action = 'support.message_hidden' and target_id = '00000000-0000-4000-8000-0000000000b1') = 'abusive', 'the audit row has the reason';
  assert not exists (select 1 from public.admin_audit_logs where action like 'support.%' and (coalesce(before::text, '') || coalesce(after::text, '') || coalesce(reason, '')) ilike '%private words%'), 'no audit row holds the text of a message (SUP-10)';
end $$;

-- 2. What the two sides see of a hidden message (C7): the owner keeps the own text and loses the text of a hidden answer.
do $$
declare r jsonb;
begin
  set local role authenticated;
  perform t.as_user('00000000-0000-4000-8000-0000000000a1');
  r := public.fc_support_list_messages(current_setting('t.conv')::uuid, null, 100);
  assert (select e ->> 'body' from jsonb_array_elements(r) e where e ->> 'id' = '00000000-0000-4000-8000-0000000000b1') = 'private words of the user', 'the owner still reads the own hidden message';
  assert (select e ->> 'hidden_at' is not null from jsonb_array_elements(r) e where e ->> 'id' = '00000000-0000-4000-8000-0000000000b1'), 'and sees that it is hidden';
  assert (select e -> 'body' from jsonb_array_elements(r) e where e ->> 'id' = '00000000-0000-4000-8000-0000000000b2') = 'null'::jsonb, 'a hidden answer has no text for the owner';
  perform t.as_user('00000000-0000-4000-8000-0000000000a2');
  r := public.fc_support_list_messages(current_setting('t.conv')::uuid, null, 100);
  assert (select e ->> 'hidden_reason' from jsonb_array_elements(r) e where e ->> 'id' = '00000000-0000-4000-8000-0000000000b2') = 'wrong answer', 'the agent sees the reason';
  reset role;
end $$;

-- 3. Blocking: agents only, a reason and a future end are required, there must be a conversation (SUP-14).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a3');
select t.expect_error($q$select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', now() + interval '1 day', 'spam')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000a2');
select t.expect_error($q$select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', now() + interval '1 day', null)$q$, '22023');
select t.expect_error($q$select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', now() + interval '1 day', '   ')$q$, '22023');
select t.expect_error($q$select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', now() - interval '1 minute', 'spam')$q$, '22023');
select t.expect_error($q$select public.fc_support_block_user(null, now() + interval '1 day', 'spam')$q$, '22023');
select t.expect_error($q$select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a4', now() + interval '1 day', 'spam')$q$, 'P0002');

-- A block stops the sending and keeps the history readable; the same block again changes and audits nothing.
select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', 'infinity', 'harassment');
select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', 'infinity', 'harassment');
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000b3', 'let me in')$q$, 'SP001');
do $$ begin assert jsonb_array_length(public.fc_support_list_messages(current_setting('t.conv')::uuid)) >= 2, 'a blocked user still reads the history'; end $$;
reset role;
do $$ begin
  assert (select blocked_until from public.support_conversations) = 'infinity', 'blocked for good';
  assert (select count(*) from public.admin_audit_logs where action = 'support.user_blocked') = 1, 'the block is audited once, with who and why';
  assert (select reason from public.admin_audit_logs where action = 'support.user_blocked') = 'harassment', 'with the reason';
end $$;

-- A block with an end, then lifting it (null): the user can send again, and the lifting is audited.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a2');
select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', now() + interval '1 hour', 'cool down');
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select t.expect_error($q$select public.fc_support_send_message('00000000-0000-4000-8000-0000000000b3', 'let me in')$q$, 'SP001');
select t.as_user('00000000-0000-4000-8000-0000000000a2');
select public.fc_support_block_user('00000000-0000-4000-8000-0000000000a1', null);
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select public.fc_support_send_message('00000000-0000-4000-8000-0000000000b3', 'thank you');
reset role;
do $$ begin
  assert (select blocked_until from public.support_conversations) is null, 'the block is lifted';
  assert (select count(*) from public.admin_audit_logs where action = 'support.user_unblocked') = 1, 'lifting is audited';
  assert (select count(*) from public.admin_audit_logs where action = 'support.user_blocked') = 2, 'one more audit row for the block with an end';
end $$;

-- 4. The daily job: closes what waited for the person, deletes what is closed past its retention, and is not callable by anyone.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a2');
select t.expect_error($q$select public.fc_support_purge_conversations()$q$, '42501');
reset role;
update public.support_conversations set status = 'waiting_user', closed_at = null, last_message_by = 'agent', last_message_at = now() - interval '6 days';
do $$ begin
  assert public.fc_support_purge_conversations() = '{"auto_closed": 0, "deleted": 0}'::jsonb, 'six days of waiting is not enough';
  assert (select status from public.support_conversations) = 'waiting_user';
end $$;
update public.support_conversations set last_message_at = now() - interval '8 days';
do $$ begin
  assert public.fc_support_purge_conversations() = '{"auto_closed": 1, "deleted": 0}'::jsonb, 'eight days of waiting closes the conversation';
  assert (select status from public.support_conversations) = 'closed' and (select closed_at from public.support_conversations) is not null, 'closed with a closing time';
  assert (select count(*) from public.support_messages where system_event = 'auto_closed') = 1, 'with a marker';
  assert public.fc_support_purge_conversations() = '{"auto_closed": 0, "deleted": 0}'::jsonb, 'running again changes nothing';
end $$;
update public.app_settings set value = '30'::jsonb where key = 'support.retention_days';
update public.support_conversations set closed_at = now() - interval '29 days';
do $$ begin assert (public.fc_support_purge_conversations() ->> 'deleted')::int = 0, 'a conversation closed 29 days ago is kept when the retention is 30'; end $$;
update public.support_conversations set closed_at = now() - interval '31 days';
do $$ begin
  assert (public.fc_support_purge_conversations() ->> 'deleted')::int = 1, 'closed 31 days ago is deleted';
  assert (select count(*) from public.support_conversations) = 0 and (select count(*) from public.support_messages) = 0, 'with all its messages';
end $$;

rollback;
