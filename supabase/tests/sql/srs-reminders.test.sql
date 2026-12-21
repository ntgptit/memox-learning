-- Hybrid SRS reminders (M41, docs/plans/2026-12-18-srs-reminder-hybrid-design.md sections 3.3, 3.5, 3.7): schedule marking,
-- claim/apply races, backlog, activity TTL, receipts and their matching, retention, and that no reminder ever reaches pg_net.
-- Vault and pg_net are not installed in the test database: this file stubs both inside its transaction. Run by scripts/test-db.sh.

begin;

create schema vault;
create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
create schema net;
create table net.http_request_queue (id bigserial primary key, url text, headers jsonb, body jsonb);
create function net.http_post(url text, headers jsonb, body jsonb) returns bigint language sql as $$
  insert into net.http_request_queue (url, headers, body) values (url, headers, body) returning id
$$;
insert into vault.decrypted_secrets values
  ('push_webhook_secret', 'push-secret'), ('push_function_url', 'https://example.test/functions/v1/push');

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language')
on conflict (id) do nothing;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'b@example.test');
insert into public.srs_box_groups (id, owner_id) values ('00000000-0000-4000-8000-0000000001a1', '00000000-0000-4000-8000-0000000000c1');
insert into public.srs_boxes (id, owner_id, group_id, position, review_interval_ms) values
  ('00000000-0000-4000-8000-0000000001b1', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001a1', 1, 3600000),
  ('00000000-0000-4000-8000-0000000001b2', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001a1', 2, 86400000);
insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name, second_name) values
  ('00000000-0000-4000-8000-0000000001d1', '00000000-0000-4000-8000-0000000000c1', 1, 2, 'Root', 'Gốc');
insert into public.decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name) values
  ('00000000-0000-4000-8000-0000000001d2', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001d1', 1, 2, 'Child'),
  ('00000000-0000-4000-8000-0000000001d3', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001d1', 1, 2, 'Child 2');
insert into public.cards (id, owner_id, deck_id) values
  ('00000000-0000-4000-8000-0000000001e1', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001d3'),
  ('00000000-0000-4000-8000-0000000001e2', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001d2');

-- 1. Writing progress creates the schedule, marked for recomputation; a second write before any run writes nothing more.
insert into public.card_progress (id, owner_id, box_id, last_answered_at) values
  ('00000000-0000-4000-8000-0000000001e1', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001b1', '2026-12-18 08:00:00.123456+00'),
  ('00000000-0000-4000-8000-0000000001e2', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000001b2', '2026-12-18 07:00:00+00');
do $$ begin
  assert (select needs_recompute and input_version = 0 from public.srs_reminder_schedules where user_id = '00000000-0000-4000-8000-0000000000c1'),
    'the first progress write creates a schedule to recompute';
  assert (select count(*) from public.srs_reminder_schedules) = 1, 'only the owner of the rows gets a schedule';
end $$;
update public.card_progress set attempt_count = attempt_count + 1 where owner_id = '00000000-0000-4000-8000-0000000000c1';
do $$ begin
  assert (select input_version from public.srs_reminder_schedules where user_id = '00000000-0000-4000-8000-0000000000c1') = 0,
    'an already marked schedule without a run is not written again';
end $$;
-- A preference outside reminder.* does not mark; a user without a time zone is claimed but has no zone to plan with.
update public.srs_reminder_schedules set needs_recompute = false;
insert into public.user_preferences (id, owner_id, key, value) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c1', 'study.audio', 'true');
do $$ begin
  assert not (select needs_recompute from public.srs_reminder_schedules), 'a preference outside reminder.* does not mark';
end $$;
insert into public.user_preferences (id, owner_id, key, value) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c1', 'reminder.windows', '[{"start": "07:00", "end": "22:00"}]');
do $$ begin
  assert (select needs_recompute from public.srs_reminder_schedules), 'a reminder.* preference marks';
end $$;

-- 2. Activity TTL: the touch writes, a second touch within 2 minutes does not, the zone is checked; an active learner is not claimed.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);
do $$ begin
  assert public.fc_srs_touch_activity('Asia/Ho_Chi_Minh'), 'the first touch writes';
  assert not public.fc_srs_touch_activity('Asia/Ho_Chi_Minh'), 'a touch within 2 minutes writes nothing (many tabs, one write)';
  assert public.fc_srs_touch_activity('Asia/Seoul'), 'a new zone is written at once';
  assert not public.fc_srs_touch_activity('Not/AZone'), 'an unknown zone keeps the stored one';
  assert not public.fc_srs_touch_activity('+07'), 'an offset is not an IANA name';
end $$;
reset role;
do $$ begin
  assert (select time_zone from public.srs_reminder_schedules) = 'Asia/Seoul', 'the zone is the last valid one';
  assert (select active_until > now() + interval '4 minutes' from public.srs_reminder_schedules), 'active for 5 minutes';
  assert (select count(*) from public.fc_srs_claim_reminder_batch(10)) = 0, 'an active learner is never claimed';
  assert not public.fc_srs_dispatch_reminders(), 'nothing to do: the dispatcher calls nothing';
end $$;
update public.srs_reminder_schedules set active_until = now() - interval '1 second';
set local role authenticated;
do $$ begin
  assert public.fc_srs_touch_activity('Asia/Seoul'), 'after the TTL a touch writes again';
end $$;
reset role;
update public.srs_reminder_schedules set active_until = now() - interval '1 second';

-- 3. The dispatcher calls the function once only with both Vault secrets, never another URL.
do $$ begin
  assert not public.fc_srs_dispatch_reminders(), 'no secret: nothing is sent';
  assert (select count(*) from net.http_request_queue) = 0, 'no request without the secrets';
end $$;
insert into vault.decrypted_secrets values ('srs_reminders_webhook_secret', 'srs-secret'), ('srs_reminders_function_url', 'https://example.test/functions/v1/srs-reminders');
do $$ begin
  assert public.fc_srs_dispatch_reminders(), 'work and both secrets: one call';
  assert (select count(*) from net.http_request_queue) = 1, 'exactly one request';
  assert (select headers ->> 'Authorization' from net.http_request_queue) = 'Bearer srs-secret', 'the Vault secret is the bearer token';
end $$;
truncate net.http_request_queue;

-- 4. Claim returns the engine inputs: due instants per root deck (ms, cut like JS Date), settings, smallest interval.
create temporary table claim_1 on commit drop as select * from public.fc_srs_claim_reminder_batch(10);
do $$ declare v record; begin
  select * into v from claim_1;
  assert (select count(*) from claim_1) = 1, 'one schedule claimed';
  assert v.lease_id is not null and v.claimed_version = (select input_version from public.srs_reminder_schedules), 'lease and version';
  assert v.time_zone = 'Asia/Seoul', 'the zone';
  assert v.reminder_windows = '[{"start": "07:00", "end": "22:00"}]'::jsonb and v.reminder_enabled is null, 'the stored settings, raw';
  assert v.smallest_interval_ms = 3600000, 'the smallest interval of boxes 1..7';
  assert jsonb_array_length(v.decks) = 1, 'the cards of both child decks count for their root';
  assert v.decks -> 0 ->> 'id' = '00000000-0000-4000-8000-0000000001d1', 'the root deck';
  assert v.decks -> 0 -> 'due' = jsonb_build_array(
    (extract(epoch from timestamptz '2026-12-18 08:00:00.123+00') * 1000)::bigint + 3600000,
    (extract(epoch from timestamptz '2026-12-18 07:00:00+00') * 1000)::bigint + 86400000), 'due = last answer cut to ms + interval, sorted';
  assert v.web_push_devices = '[]'::jsonb, 'no web push device';
  assert (select count(*) from public.fc_srs_claim_reminder_batch(10)) = 0, 'a leased row is not claimed again';
  assert not public.fc_srs_dispatch_reminders(), 'a leased row is not work for the dispatcher';
end $$;

-- 5. Race: the inputs change between claim and apply -> stale_input, the recompute request survives.
update public.card_progress set attempt_count = attempt_count + 1 where id = '00000000-0000-4000-8000-0000000001e1';
do $$ declare v record; r record; begin
  select * into v from claim_1;
  select * into r from public.fc_srs_apply_reminder_result(v.user_id, v.lease_id, v.claimed_version, now() + interval '1 hour', null);
  assert r.status = 'stale_input', 'a change during the run makes its result stale';
  assert (select needs_recompute and lease_id is null and next_reminder_at is null from public.srs_reminder_schedules), 'recompute kept, lease freed, nothing written';
end $$;

-- 6. Race: the lease expires, another run claims, the old run applies late -> stale_lease; the new run applies.
create temporary table claim_2 on commit drop as select * from public.fc_srs_claim_reminder_batch(10);
update public.srs_reminder_schedules set leased_until = now() - interval '1 second';
create temporary table claim_3 on commit drop as select * from public.fc_srs_claim_reminder_batch(10);
do $$ declare old record; fresh record; r record; v_slot bigint := (extract(epoch from now()) * 1000)::bigint; begin
  select * into old from claim_2;
  select * into fresh from claim_3;
  assert old.lease_id <> fresh.lease_id, 'a new lease';
  select * into r from public.fc_srs_apply_reminder_result(old.user_id, old.lease_id, old.claimed_version, now(), jsonb_build_object('trigger_due_at', 1, 'slot_at', v_slot));
  assert r.status = 'stale_lease', 'a late worker writes nothing';
  assert (select count(*) from public.notifications where kind = 'srs.review_reminder') = 0, 'no reminder from the late worker';
  select * into r from public.fc_srs_apply_reminder_result(fresh.user_id, fresh.lease_id, fresh.claimed_version, now() + interval '1 hour',
    jsonb_build_object('trigger_due_at', 1766048400123, 'slot_at', v_slot, 'total', 2,
                       'decks', jsonb_build_array(jsonb_build_object('id', '00000000-0000-4000-8000-0000000001d1', 'name', 'Root', 'count', 2))));
  assert r.status = 'applied' and r.notification_id is not null, 'the current run writes its reminder';
  assert (select payload ->> 'source' from public.notifications where id = r.notification_id) = 'server', 'source server';
  assert (select dedupe_key from public.notifications where id = r.notification_id) = 'srs-reminder:1766048400123', 'the event key';
  assert (select category = 'study' and counts_badge and not actionable from public.notifications where id = r.notification_id), 'kind info';
  assert (select not needs_recompute and lease_id is null and next_reminder_at > now() and last_reminded_at is not null
            from public.srs_reminder_schedules), 'next slot stored, lease freed';
end $$;

-- 6b. A run that ran out of time frees the leases it did not reach (M41-04); another run's lease is never freed.
update public.srs_reminder_schedules set next_reminder_at = now() - interval '1 minute';
do $$ declare v record; begin
  select * into v from public.fc_srs_claim_reminder_batch(10);
  assert not public.fc_srs_release_reminder_lease(v.user_id, gen_random_uuid()), 'another lease is not freed';
  assert (select count(*) from public.fc_srs_claim_reminder_batch(10)) = 0, 'still held by its run';
  assert public.fc_srs_release_reminder_lease(v.user_id, v.lease_id), 'the own lease is freed';
  assert (select lease_id is null and leased_until is null and next_reminder_at < now() from public.srs_reminder_schedules),
    'free again, the slot untouched, so the next minute claims it';
end $$;

-- 7. Two concurrent claims never return the same row (skip locked), and a reminder slot ahead of now is refused.
update public.srs_reminder_schedules set next_reminder_at = now() - interval '1 minute';
do $$ declare first_lease uuid; v record; begin
  select lease_id into first_lease from public.fc_srs_claim_reminder_batch(10);
  assert first_lease is not null, 'claimed';
  assert (select count(*) from public.fc_srs_claim_reminder_batch(10)) = 0, 'the second claim finds the row held';
  select * into v from public.srs_reminder_schedules;
  begin
    perform public.fc_srs_apply_reminder_result(v.user_id, v.lease_id, v.input_version, null,
      jsonb_build_object('trigger_due_at', 5, 'slot_at', (extract(epoch from now() + interval '10 minutes') * 1000)::bigint));
    assert false, 'a slot in the future must be refused';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.fc_srs_apply_reminder_result(v.user_id, v.lease_id, v.input_version, null,
      jsonb_build_object('trigger_due_at', 5, 'slot_at', (extract(epoch from now() + interval '30 seconds') * 1000)::bigint));
    assert false, 'a slot 30 seconds ahead must be refused: a reminder is never sent early (TC01)';
  exception when sqlstate '22023' then null;
  end;
  perform public.fc_srs_apply_reminder_result(v.user_id, v.lease_id, v.input_version, null, null);
end $$;

-- 8. The same trigger instant twice (server again, or device first) never makes a second reminder.
do $$ declare v record; r record; begin
  update public.srs_reminder_schedules set needs_recompute = true;
  select * into v from public.fc_srs_claim_reminder_batch(10);
  select * into r from public.fc_srs_apply_reminder_result(v.user_id, v.lease_id, v.claimed_version, null,
    jsonb_build_object('trigger_due_at', 1766048400123, 'slot_at', (extract(epoch from now()) * 1000)::bigint, 'total', 2));
  assert r.status = 'applied' and r.notification_id is null, 'a known key writes no second reminder (and so no push)';
  assert (select count(*) from public.notifications where kind = 'srs.review_reminder') = 1, 'still one reminder';
  assert (select count(*) from net.http_request_queue) = 0, 'a server reminder never goes through the push trigger';
end $$;

-- 9. Receipts: owner, validity, exact key, covering span, device fallback, idempotence.
set local role authenticated;
do $$ declare v_slot bigint := (extract(epoch from now()) * 1000)::bigint; v_server uuid; begin
  select id into v_server from public.notifications where kind = 'srs.review_reminder';
  assert public.fc_srs_record_reminder_receipt('delivered', now(), '00000000-0000-4000-8000-0000000000c2', 1766048400123, v_slot) = 'ignored_owner', 'another account';
  assert public.fc_srs_record_reminder_receipt('shown', now(), '00000000-0000-4000-8000-0000000000c1', 1766048400123, v_slot) = 'ignored_invalid', 'unknown kind';
  assert public.fc_srs_record_reminder_receipt('delivered', now() + interval '10 minutes', '00000000-0000-4000-8000-0000000000c1', 1766048400123, v_slot) = 'ignored_invalid', 'future';
  assert public.fc_srs_record_reminder_receipt('delivered', now() - interval '31 days', '00000000-0000-4000-8000-0000000000c1', 1766048400123, v_slot) = 'ignored_invalid', 'too old';
  assert public.fc_srs_record_reminder_receipt('delivered', now(), '00000000-0000-4000-8000-0000000000c1', 1766048400123, 1766048400000) = 'ignored_invalid', 'slot before trigger';
  assert public.fc_srs_record_reminder_receipt('delivered', now(), '00000000-0000-4000-8000-0000000000c1', 1766048400123, v_slot) = 'recorded', 'exact key';
  assert public.fc_srs_record_reminder_receipt('delivered', now(), '00000000-0000-4000-8000-0000000000c1', 1766048400123, v_slot) = 'duplicate', 'same event again: no new row';
  assert public.fc_srs_record_reminder_receipt('opened', now(), null, null, null, v_server) = 'recorded', 'web opened by id';
  assert public.fc_srs_record_reminder_receipt('opened', now(), null, null, null, gen_random_uuid()) = 'ignored_owner', 'an unknown id';
  -- A device trigger inside [server trigger, server slot + 1 minute) is the same reminder.
  assert public.fc_srs_record_reminder_receipt('opened', now(), '00000000-0000-4000-8000-0000000000c1', 1766048400999, v_slot) = 'duplicate', 'covered by the server reminder';
  -- A device trigger after that span is a reminder the server never wrote: a device-sourced row, no push.
  assert public.fc_srs_record_reminder_receipt('delivered', now(), '00000000-0000-4000-8000-0000000000c1', v_slot + 120000, v_slot + 120000, null, 3) = 'recorded', 'device fallback';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.notifications where kind = 'srs.review_reminder') = 2, 'one device-sourced reminder added';
  assert (select payload ->> 'source' from public.notifications where kind = 'srs.review_reminder' order by (payload ->> 'slot_at')::bigint desc limit 1) = 'device', 'source device';
  assert (select count(*) from public.srs_reminder_receipts) = 3, 'delivered + opened of the server reminder, delivered of the device one';
  assert (select count(*) from net.http_request_queue) = 0, 'a device-sourced reminder never reaches pg_net';
  assert (select read_at is not null from public.notifications where dedupe_key = 'srs-reminder:1766048400123'),
    'an Opened receipt marks its reminder read (TC04)';
  assert (select read_at is null from public.notifications where kind = 'srs.review_reminder' and payload ->> 'source' = 'device'),
    'a Delivered receipt leaves the reminder unread';
  update public.notifications set read_at = null where dedupe_key = 'srs-reminder:1766048400123';
end $$;
set local role authenticated;
do $$ begin
  assert public.fc_srs_record_reminder_receipt('opened', now(), '00000000-0000-4000-8000-0000000000c1', 1766048400999,
    (extract(epoch from now()) * 1000)::bigint) = 'duplicate', 'a native tap on a reminder already opened';
end $$;
reset role;
do $$ begin
  assert (select read_at is not null from public.notifications where dedupe_key = 'srs-reminder:1766048400123'),
    'a native Opened receipt, matched by its trigger, marks the covering reminder read even when the receipt is known';
end $$;

-- 10. The study category switched off: no reminder row, no push, the schedule still moves.
insert into public.user_preferences (id, owner_id, key, value) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c1', 'notifications.categories', '{"study": false}');
do $$ declare v record; r record; begin
  update public.srs_reminder_schedules set needs_recompute = true;
  select * into v from public.fc_srs_claim_reminder_batch(10);
  select * into r from public.fc_srs_apply_reminder_result(v.user_id, v.lease_id, v.claimed_version, null,
    jsonb_build_object('trigger_due_at', 1866048400123, 'slot_at', (extract(epoch from now()) * 1000)::bigint, 'total', 1));
  assert r.status = 'applied' and r.notification_id is null, 'category off: nothing in the inbox';
end $$;
delete from public.user_preferences where key = 'notifications.categories';

-- 11. Retention: the 30 newest reminders stay; the other kinds keep their own cap; receipts go with their reminder.
insert into public.notifications (recipient_id, category, kind, counts_badge, payload, dedupe_key, created_at, read_at)
select '00000000-0000-4000-8000-0000000000c1', 'study', 'srs.review_reminder', true,
       jsonb_build_object('trigger_due_at', 1000 + i, 'slot_at', 2000 + i, 'source', 'server'), 'srs-reminder:' || (1000 + i),
       now() - make_interval(days => 2, mins => i), null
  from generate_series(1, 40) i;
insert into public.notifications (recipient_id, category, kind, counts_badge, read_at, updated_at)
select '00000000-0000-4000-8000-0000000000c1', 'wallet', 'wallet.adjusted', false, now(), now() - make_interval(mins => i)
  from generate_series(1, 200) i;
do $$ begin
  perform public.fc_notifications_trim_notifications('00000000-0000-4000-8000-0000000000c1');
  assert (select count(*) from public.notifications where kind = 'srs.review_reminder') = 30, 'the 30 newest reminders';
  assert (select count(*) from public.notifications where kind = 'wallet.adjusted') = 200, 'reminders do not push business rows out of the cap of 200';
  assert (select count(*) from public.srs_reminder_receipts) = 3, 'the receipts of the two newest reminders stay';
  assert exists (select 1 from public.notifications where dedupe_key = 'srs-reminder:1766048400123'), 'the newest stays';
end $$;
delete from public.notifications where dedupe_key = 'srs-reminder:1766048400123';
do $$ begin
  assert (select count(*) from public.srs_reminder_receipts) = 1, 'receipts are deleted with their reminder';
  perform public.fc_notifications_purge_notifications();
  assert (select count(*) from public.notifications where kind = 'srs.review_reminder') = 29, 'purge removes no reminder under the cap (29 left after the delete)';
end $$;

-- 12. Backlog after downtime: the claim returns the stale slot so the function can spread it; the oldest slot first.
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000c3', 'c@example.test');
insert into public.srs_reminder_schedules (user_id, time_zone, next_reminder_at, needs_recompute) values
  ('00000000-0000-4000-8000-0000000000c3', 'UTC', now() - interval '3 hours', false);
update public.srs_reminder_schedules set next_reminder_at = now() - interval '1 hour', needs_recompute = false, lease_id = null, leased_until = null
 where user_id = '00000000-0000-4000-8000-0000000000c1';
do $$ declare first record; begin
  select * into first from public.fc_srs_claim_reminder_batch(1);
  assert first.user_id = '00000000-0000-4000-8000-0000000000c3', 'the oldest slot is claimed first';
  assert first.previous_reminder_at < now() - interval '30 minutes', 'the stale slot is returned for the spread';
end $$;

-- 13. Deleting a learner deletes the schedule without the triggers re-creating it.
delete from auth.users where id = '00000000-0000-4000-8000-0000000000c1';
do $$ begin
  assert not exists (select 1 from public.srs_reminder_schedules where user_id = '00000000-0000-4000-8000-0000000000c1'), 'no schedule left';
end $$;

-- 14. Grants: learners call touch and receipts only; the claim, apply and dispatch are not theirs.
do $$ begin
  assert has_function_privilege('authenticated', 'public.fc_srs_touch_activity(text)', 'execute'), 'touch';
  assert not has_function_privilege('authenticated', 'public.fc_srs_claim_reminder_batch(integer)', 'execute'), 'claim is service only';
  assert not has_function_privilege('authenticated', 'public.fc_srs_apply_reminder_result(uuid, uuid, bigint, timestamptz, jsonb)', 'execute'), 'apply is service only';
  assert not has_function_privilege('authenticated', 'public.fc_srs_dispatch_reminders()', 'execute'), 'dispatch is cron only';
  assert not has_function_privilege('anon', 'public.fc_srs_record_reminder_receipt(text, timestamptz, uuid, bigint, bigint, uuid, integer, jsonb)', 'execute'), 'no anon receipt';
  assert has_function_privilege('service_role', 'public.fc_srs_claim_reminder_batch(integer)', 'execute'), 'claim for the function';
  assert not has_function_privilege('authenticated', 'public.fc_srs_release_reminder_lease(uuid, uuid)', 'execute'), 'release is service only';
  assert has_function_privilege('service_role', 'public.fc_srs_release_reminder_lease(uuid, uuid)', 'execute'), 'release for the function';
  assert not has_table_privilege('authenticated', 'public.srs_reminder_schedules', 'select'), 'schedules are not readable';
  assert not has_table_privilege('authenticated', 'public.srs_reminder_receipts', 'select'), 'receipts are internal only';
end $$;

rollback;
