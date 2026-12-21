-- Notification inbox: marks from the client, purge and the cap (WBS-NTF-BE-002, migration 20261123020000_notification_marks_purge.sql;
-- docs/product/features/notifications.md NTF-05, NTF-06, NTF-10, AC-N05 server side, AC-N09). Run by scripts/test-db.sh with every migration applied.
--   ...91 recipient A   ...92 recipient B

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

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000091', 'a@example.test'),
  ('00000000-0000-4000-8000-000000000092', 'b@example.test');

-- A: one informational row (id ...c1), one waiting for an action (...c2), one more informational (...c3). B: one row (...c4).
insert into public.notifications (id, recipient_id, category, kind, actionable, counts_badge, ref_kind, ref_id) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000091', 'class', 'class.assignment_new', false, true, null, null),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000091', 'class', 'class.attempt_pending', true, true, 'exam_attempt', '00000000-0000-4000-8000-0000000000d1'),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-000000000091', 'class', 'class.result_ready', false, false, null, null),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-000000000092', 'class', 'class.assignment_new', false, true, null, null);

set local role authenticated;

-- 1. Only a signed-in caller; the batch must be an array of at most 500.
select set_config('request.jwt.claim.sub', '', true);
select t.expect_error($q$select public.fc_notifications_apply_marks('[]')$q$, '42501');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
select t.expect_error($q$select public.fc_notifications_apply_marks('{"op":"read_all"}')$q$, '22023');
select t.expect_error($q$select public.fc_notifications_apply_marks(null)$q$, '22023');
select t.expect_error($q$select public.fc_notifications_apply_marks((select jsonb_agg(jsonb_build_object('op', 'opened')) from generate_series(1, 501)))$q$, '22023');

-- 2. "opened" sets the moment, forward only; the time cannot be in the future.
select public.fc_notifications_apply_marks('[{"op":"opened","at":"2026-11-01T10:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notification_state where owner_id = '00000000-0000-4000-8000-000000000091' and last_opened_at = '2026-11-01T10:00:00Z'$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"opened","at":"2026-10-01T10:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notification_state where last_opened_at = '2026-11-01T10:00:00Z'$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"opened","at":"2999-01-01T00:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notification_state where last_opened_at <= now()$q$, 1);

-- 3. "read": own rows only, forward only (AC-N05); another person's id, a bad id and an unknown operation are ignored.
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c1","at":"2026-11-02T08:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c1' and read_at = '2026-11-02T08:00:00Z'$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c1","at":"2026-11-03T08:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c1' and read_at = '2026-11-02T08:00:00Z'$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c4"},{"op":"read","id":"not-a-uuid"},{"op":"nonsense"},{"op":"read"}]');
select t.expect_count($q$select count(*) from public.notifications where read_at is not null$q$, 1);
-- Reading a row that waits for an action is allowed (the person opened it).
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c2"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c2' and read_at is not null and actionable$q$, 1);
reset role;
update public.notifications set read_at = null where id = '00000000-0000-4000-8000-0000000000c2';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);

-- 4. "read_all" (NTF-06): everything unread except what still waits for an action, and not what changed after the device's time.
select public.fc_notifications_apply_marks('[{"op":"read_all","at":"2026-11-01T00:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c3' and read_at is null$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"read_all"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c3' and read_at is not null$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c2' and read_at is null and actionable$q$, 1);
-- B's rows were never touched by A's marks; sending the same batch again changes nothing.
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000092' and read_at is null$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091' and read_at is not null$q$, 2);

-- 4b. "seen" (M40, BUG-05): a mark covers only the version the device showed; a row merged or created after it stays unread.
insert into public.notifications (id, recipient_id, category, kind, actionable, counts_badge, ref_kind, ref_id, updated_at) values
  ('00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-000000000091', 'class', 'class.assignment_new', false, true, null, null, '2026-11-05T00:00:00Z'),
  ('00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-000000000091', 'class', 'class.assignment_new', false, true, null, null, '2026-11-07T00:00:00Z'),
  ('00000000-0000-4000-8000-0000000000c7', '00000000-0000-4000-8000-000000000091', 'class', 'class.assignment_new', false, true, null, null, '2026-11-03T00:00:00Z');
update public.notification_state set last_opened_at = '2026-11-01T00:00:00Z' where owner_id = '00000000-0000-4000-8000-000000000091';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c5","at":"2026-11-08T00:00:00Z","seen":"2026-11-04T00:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c5' and read_at is null$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c5","at":"2026-11-08T00:00:00Z","seen":"2026-11-05T00:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c5' and read_at = '2026-11-08T00:00:00Z'$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"read_all","at":"2026-11-08T00:00:00Z","seen":"2026-11-06T00:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c6' and read_at is null$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c7' and read_at is not null$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"opened","at":"2026-11-09T00:00:00Z","seen":"2026-11-06T00:00:00Z"}]');
select t.expect_count($q$select count(*) from public.notification_state where owner_id = '00000000-0000-4000-8000-000000000091' and last_opened_at = '2026-11-06T00:00:00Z'$q$, 1);
-- The device keeps milliseconds; the server keeps microseconds. The version the device saw still covers its row.
reset role;
update public.notifications set updated_at = '2026-11-03T00:00:00.123456Z', read_at = null where id = '00000000-0000-4000-8000-0000000000c7';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c7","at":"2026-11-08T00:00:00Z","seen":"2026-11-03T00:00:00.123Z"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c7' and read_at is not null$q$, 1);
select public.fc_notifications_apply_marks('[{"op":"read","id":"00000000-0000-4000-8000-0000000000c6","at":"2026-11-08T00:00:00Z","seen":"not-a-time"}]');
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c6' and read_at = '2026-11-08T00:00:00Z'$q$, 1);
reset role;
delete from public.notifications where id in ('00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-0000000000c7');

-- 5. Purge (NTF-10): old read rows go, a row waiting for an action stays, an expired one stops waiting.
update public.notifications set read_at = now() - interval '31 days' where id = '00000000-0000-4000-8000-0000000000c1';
update public.notifications set read_at = now() - interval '5 days' where id = '00000000-0000-4000-8000-0000000000c3';
update public.notifications set read_at = now() - interval '90 days' where id = '00000000-0000-4000-8000-0000000000c2';
select t.expect_count($q$select public.fc_notifications_purge_notifications()$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c1'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where id in ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c3')$q$, 2);
update public.notifications set expires_at = now() - interval '1 day', read_at = null where id = '00000000-0000-4000-8000-0000000000c2';
select public.fc_notifications_purge_notifications();
select t.expect_count($q$select count(*) from public.notifications where id = '00000000-0000-4000-8000-0000000000c2' and not actionable and resolved_at is not null$q$, 1);
select t.expect_error($q$set local role authenticated; select public.fc_notifications_purge_notifications()$q$, '42501');
reset role;
select t.expect_error($q$set local role authenticated; select public.fc_notifications_trim_notifications('00000000-0000-4000-8000-000000000091')$q$, '42501');
reset role;

-- 6. The cap (AC-N09): over 200 rows, read rows that do not wait go first, kinds outside the badge before the others, oldest first.
delete from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091';
insert into public.notifications (recipient_id, category, kind, actionable, counts_badge, updated_at, read_at)
select '00000000-0000-4000-8000-000000000091', 'class', 'class.result_ready', false, false, now() - make_interval(mins => g), now() - interval '1 day'
  from generate_series(1, 150) g;
insert into public.notifications (recipient_id, category, kind, actionable, counts_badge, updated_at, read_at)
select '00000000-0000-4000-8000-000000000091', 'class', 'class.assignment_new', false, true, now() - make_interval(mins => g), now() - interval '1 day'
  from generate_series(1, 50) g;
insert into public.notifications (recipient_id, category, kind, actionable, counts_badge, ref_kind, ref_id)
select '00000000-0000-4000-8000-000000000091', 'class', 'class.attempt_pending', true, true, 'exam_attempt', gen_random_uuid() from generate_series(1, 20);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091'$q$, 220);
-- public.fc_notifications_create_notification() keeps the cap by itself: one new row, 21 over, and the 21 removed are the oldest non-badge read rows.
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'class.assignment_changed', '{}');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091'$q$, 200);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091' and kind = 'class.result_ready'$q$, 129);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091' and kind = 'class.assignment_new'$q$, 50);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091' and actionable$q$, 20);
-- The oldest of the removed ones is gone, the newest non-badge row stays.
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.result_ready' and updated_at > now() - interval '5 minutes'$q$, 4);
-- When nothing is removable the cap is exceeded rather than losing a row that waits or is unread.
update public.notifications set read_at = null where recipient_id = '00000000-0000-4000-8000-000000000091';
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000091', 'class.assignment_changed', '{}');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091'$q$, 201);
-- The daily purge applies the cap to any recipient over it.
update public.notifications set read_at = now() - interval '1 hour' where recipient_id = '00000000-0000-4000-8000-000000000091' and not actionable;
select t.expect_count($q$select public.fc_notifications_purge_notifications()$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000091'$q$, 200);

rollback;
