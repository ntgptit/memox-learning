-- Notification inbox: store, public.fc_notifications_create_notification(), public.fc_notifications_resolve_notifications() (WBS-NTF-BE-001, migration 20261123010000_notification_inbox.sql;
-- docs/product/features/notifications.md N1, N5, N7, NTF-01, NTF-02, NTF-07..09, AC-N01, AC-N02, AC-N04, AC-N07). Run by scripts/test-db.sh
-- with every migration applied.   ...81 recipient A   ...82 recipient B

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
  ('00000000-0000-4000-8000-000000000081', 'a@example.test'),
  ('00000000-0000-4000-8000-000000000082', 'b@example.test');

-- 1. public.fc_notifications_create_notification() creates a row from the kind's catalogue entry; an unknown kind and an oversized payload are refused.
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.assignment_new', '{"class_name":"Lớp 1"}',
  'class_assignment', '00000000-0000-4000-8000-0000000000a1', 'assignment-new:L1');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000081'
  and category = 'class' and kind = 'class.assignment_new' and counts_badge and not actionable and count = 1$q$, 1);
select t.expect_error($q$select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.nonexistent')$q$, '22023');
select t.expect_error($q$select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.removed', jsonb_build_object('x', repeat('x', 5000)))$q$, '23514');
select t.expect_count($q$select count(*) from public.notifications$q$, 1);
select t.expect_count($q$select count(*) from (select public.fc_notifications_create_notification(null, 'class.removed')) s where s.fc_notifications_create_notification is null$q$, 1);

-- 2. Merging (N5, NTF-07): the same key joins the unread row; a read row stays and the next event starts a new one.
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.assignment_new', '{"class_name":"Lớp 1","n":2}',
  'class_assignment', '00000000-0000-4000-8000-0000000000a1', 'assignment-new:L1');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000081'
  and kind = 'class.assignment_new'$q$, 1);
select t.expect_count($q$select count from public.notifications where kind = 'class.assignment_new'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_new' and payload ->> 'n' = '2'$q$, 1);
update public.notifications set read_at = now() where kind = 'class.assignment_new';
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.assignment_new', '{}', null, null, 'assignment-new:L1');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_new'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_new' and read_at is null and count = 1$q$, 1);
-- A kind that does not merge ignores the key.
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.assignment_changed', '{}', null, null, 'same');
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.assignment_changed', '{}', null, null, 'same');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_changed'$q$, 2);
-- Another recipient with the same key has their own row.
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000082', 'class.assignment_new', '{}', null, null, 'assignment-new:L1');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000082'$q$, 1);

-- 3. Category switches (N7, NTF-09, AC-N07): a switched-off category creates nothing; a mandatory kind is still created.
insert into public.user_preferences (id, owner_id, key, value)
values (gen_random_uuid(), '00000000-0000-4000-8000-000000000081', 'notifications.categories', '{"class": false, "org": true}');
select t.expect_count($q$select count(*) from (select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.assignment_new', '{}', null, null, 'k-off') as id) s where s.id is null$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where dedupe_key = 'k-off'$q$, 0);
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.removed', '{"class_name":"Lớp 1"}');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.removed'$q$, 1);
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'org.added', '{}');
select t.expect_count($q$select count(*) from public.notifications where kind = 'org.added'$q$, 1);

delete from public.user_preferences where owner_id = '00000000-0000-4000-8000-000000000081';

-- 4. public.fc_notifications_resolve_notifications (NTF-08): rows of every recipient pointing at the source stop waiting; others are untouched.
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.attempt_pending', '{}', 'exam_attempt', '00000000-0000-4000-8000-0000000000b1');
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000082', 'class.attempt_pending', '{}', 'exam_attempt', '00000000-0000-4000-8000-0000000000b1');
select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000082', 'class.attempt_pending', '{}', 'exam_attempt', '00000000-0000-4000-8000-0000000000b2');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and actionable$q$, 3);
select t.expect_count($q$select public.fc_notifications_resolve_notifications('exam_attempt', '00000000-0000-4000-8000-0000000000b1')$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and actionable and ref_id = '00000000-0000-4000-8000-0000000000b2'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and resolved_at is not null and not actionable$q$, 2);
-- Informational rows are not resolved by a source change.
select t.expect_count($q$select public.fc_notifications_resolve_notifications('class_assignment', '00000000-0000-4000-8000-0000000000a1')$q$, 0);

-- 5. AC-N01, AC-N02: the API cannot write, and each recipient reads only their own rows (an admin included).
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-000000000082', 'admin');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000081', true);
select t.expect_error($q$select public.fc_notifications_create_notification('00000000-0000-4000-8000-000000000081', 'class.removed')$q$, '42501');
select t.expect_error($q$select public.fc_notifications_resolve_notifications('exam_attempt', '00000000-0000-4000-8000-0000000000b2')$q$, '42501');
select t.expect_error($q$select * from public.fc_notifications_get_kind_info('class.removed')$q$, '42501');
select t.expect_error($q$insert into public.notifications (recipient_id, category, kind, counts_badge) values ('00000000-0000-4000-8000-000000000081', 'class', 'class.removed', true)$q$, '42501');
select t.expect_error($q$update public.notifications set read_at = now()$q$, '42501');
select t.expect_error($q$delete from public.notifications$q$, '42501');
select t.expect_error($q$insert into public.notification_state (owner_id) values ('00000000-0000-4000-8000-000000000081')$q$, '42501');
select t.expect_count($q$select count(*) from public.notifications where recipient_id <> '00000000-0000-4000-8000-000000000081'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications$q$, 7);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000082', true);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000081'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications$q$, 3);
reset role;

-- 6. Deleting the account deletes the inbox.
delete from auth.users where id = '00000000-0000-4000-8000-000000000081';
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-000000000081'$q$, 0);

rollback;
