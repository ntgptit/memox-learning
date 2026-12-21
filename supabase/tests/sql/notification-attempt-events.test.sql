-- Notifications for attempt verification and removal from a class (WBS-NTF-BE-004, migration 20261123050000_notification_attempt_events.sql;
-- docs/product/features/notifications.md section 4.1, N6, AC-N06, AC-N07). Run by scripts/test-db.sh with every migration applied.
--   ...c1 teacher T   ...c2 teacher U (second teacher of the class)   ...c3 learner L   ...c4 learner M   ...c5 teacher V of another class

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
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;

-- AC-N11: whatever an event writes, a payload never holds an e-mail address, a phone number or a score (the trigger fails the event).
create function t.guard_payload() returns trigger language plpgsql as $g$
begin
  if new.payload::text ~ '@' or new.payload ?| array['email', 'phone', 'score', 'total_score', 'level', 'answer', 'answers'] then
    raise exception 'personal data in a notification payload: %', new.payload;
  end if;
  return new;
end;
$g$;
create trigger notifications_guard_payload before insert or update on public.notifications for each row execute function t.guard_payload();

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000c1', 't@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c2', 'u@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c3', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c5', 'v@example.test', '{}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000c1', 'teacher'), ('00000000-0000-4000-8000-0000000000c2', 'teacher'), ('00000000-0000-4000-8000-0000000000c5', 'teacher');
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-ntf', 'pbt', 'TOPIK');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status) values ('00000000-0000-4000-8000-00000000f004', 'de-ntf', 'Đề thông báo', '00000000-0000-4000-8000-00000000f002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000f005', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
   '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-ntf", "title": "Đề thông báo"}, "groups": []}', '{}', '{}', 1, 100, 60, null, false);

-- A class of teacher T with a second teacher U and learners L and M; another class of V.
insert into public.classes (id, owner_user_id, name, join_code) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'Lớp sáng', 'NTFAAAA2'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000c5', 'Lớp khác', 'NTFBBBB3');
insert into public.class_members (class_id, user_id, role, joined_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'teacher', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c2', 'teacher', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3', 'student', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c4', 'student', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000c5', 'teacher', now() - interval '5 days');
insert into public.class_member_periods (class_id, user_id, role, joined_via, joined_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'teacher', 'creator', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c2', 'teacher', 'teacher', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3', 'student', 'code', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c4', 'student', 'code', now() - interval '5 days'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000c5', 'teacher', 'creator', now() - interval '5 days');
insert into public.class_assignments (id, class_id, version_id, mode, max_attempts, grading_policy, created_by, created_at) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 3, 'highest',
   '00000000-0000-4000-8000-0000000000c1', now() - interval '2 days');
delete from public.notifications;

create function t.attempt(p_id uuid, p_user uuid, p_status text, p_note text default null) returns void language sql as $$
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, submitted_at, assignment_id, assignment_status, assignment_note)
  values (p_id, p_user, '00000000-0000-4000-8000-00000000f005', 'practice', 'reading', 'submitted', now() - interval '2 hours', now() - interval '1 hour',
    '00000000-0000-4000-8000-0000000000b1', p_status, p_note)
$$;

-- 1. A counted attempt says nothing. A pending one tells both teachers of the class (not the other class's teacher, not the learner).
select t.attempt('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c3', 'counted');
select t.expect_count($q$select count(*) from public.notifications where kind in ('class.attempt_pending', 'class.attempt_decided')$q$, 0);
select t.attempt('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c3', 'pending_verification', 'targets_changed');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and actionable and counts_badge$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c2') and kind = 'class.attempt_pending'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000c5')$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and (payload ->> 'pending')::int = 1 and payload ->> 'class_name' = 'Lớp sáng'
  and ref_kind = 'assignment_pending' and ref_id = '00000000-0000-4000-8000-0000000000b1'$q$, 2);

-- 2. A second pending attempt of the same assignment merges into the teachers' rows and updates the number that waits.
select t.attempt('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c4', 'pending_verification', 'targets_changed');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and count = 2 and (payload ->> 'pending')::int = 2$q$, 2);

-- 3. The teacher decides on one through the real RPC: the learner is told, the rows keep waiting for the other one (AC-N06).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_exams_decide_pending_attempt('00000000-0000-4000-8000-0000000000d2', 'count');
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c3' and kind = 'class.attempt_decided'
  and payload ->> 'decision' = 'counted' and ref_kind = 'exam_attempt' and ref_id = '00000000-0000-4000-8000-0000000000d2'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and actionable and (payload ->> 'pending')::int = 1$q$, 2);
-- 4. The last one is decided "not counted": the learner is told, and the rows of BOTH teachers stop waiting.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c2');
select public.fc_exams_decide_pending_attempt('00000000-0000-4000-8000-0000000000d3', 'personal', 'sai đề');
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c4' and kind = 'class.attempt_decided' and payload ->> 'decision' = 'personal'
  and payload ->> 'reason' = 'teacher_rejected'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_pending' and not actionable and resolved_at is not null$q$, 2);
-- The teacher's note is not copied into the payload (it can say things about the learner).
select t.expect_count($q$select count(*) from public.notifications where payload::text like '%sai đề%'$q$, 0);

-- 5. An attempt that arrives as personal with a reason tells the learner why (E27); a personal one without a reason does not.
delete from public.notifications;
select t.attempt('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000c3', 'personal', 'no_attempts_left');
select t.attempt('00000000-0000-4000-8000-0000000000d5', '00000000-0000-4000-8000-0000000000c3', 'personal');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c3' and kind = 'class.attempt_decided' and payload ->> 'reason' = 'no_attempts_left'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications$q$, 1);
-- Saving the same attempt again (no status change) says nothing more.
update public.exam_attempts set submitted_at = now() where id = '00000000-0000-4000-8000-0000000000d4';
select t.expect_count($q$select count(*) from public.notifications$q$, 1);

-- 6. Taken out of the class by a teacher: the learner is told, and the loss cannot be switched off; leaving alone says nothing.
delete from public.notifications;
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c3', 'notifications.categories', '{"class": false}');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_classes_remove_class_member('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3');
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c3' and kind = 'class.removed'
  and payload ->> 'class_name' = 'Lớp sáng' and counts_badge$q$, 1);
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c4');
select public.fc_classes_leave_class('00000000-0000-4000-8000-0000000000a1');
reset role;
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c4'$q$, 0);

-- 7. The decision and its notification are one transaction: a refused decision leaves nothing behind.
delete from public.notifications;
select t.attempt('00000000-0000-4000-8000-0000000000d6', '00000000-0000-4000-8000-0000000000c4', 'pending_verification', 'targets_changed');
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c5');
do $$ begin
  begin
    perform public.fc_exams_decide_pending_attempt('00000000-0000-4000-8000-0000000000d6', 'count');
  exception when others then null;
  end;
end $$;
reset role;
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

rollback;
