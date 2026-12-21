-- Class events of the second rank (WBS-NTF-BE-010, migration 20261123080000_notification_class_events.sql; docs/product/features/notifications.md section 4.1).
-- Run by scripts/test-db.sh with every migration applied.
--   ...c1 teacher A (owner)   ...c2 teacher B   ...c3 learner L   ...c4 learner M   ...c5 learner N (joins in the test)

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
create function t.guard_payload() returns trigger language plpgsql as $g$
begin
  if new.payload::text ~ '@' or new.payload ?| array['email', 'phone', 'score', 'total_score', 'level', 'answer', 'answers', 'join_code', 'code'] then
    raise exception 'personal data in a notification payload: %', new.payload;
  end if;
  return new;
end;
$g$;
create trigger notifications_guard_payload before insert or update on public.notifications for each row execute function t.guard_payload();

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000c1', 'a@example.test', '{}'), ('00000000-0000-4000-8000-0000000000c2', 'b@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c3', 'l@example.test', '{}'), ('00000000-0000-4000-8000-0000000000c4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c5', 'n@example.test', '{}'), ('00000000-0000-4000-8000-0000000000c6', 'o@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c7', 'p@example.test', '{}'), ('00000000-0000-4000-8000-0000000000c8', 'q@example.test', '{}');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c1', 'teacher'), ('00000000-0000-4000-8000-0000000000c2', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000c1', 'Cô An'), ('00000000-0000-4000-8000-0000000000c2', 'Thầy Bình'), ('00000000-0000-4000-8000-0000000000c3', 'Lan'),
  ('00000000-0000-4000-8000-0000000000c4', 'Minh'), ('00000000-0000-4000-8000-0000000000c5', 'Nam'), ('00000000-0000-4000-8000-0000000000c6', 'Oanh'),
  ('00000000-0000-4000-8000-0000000000c7', 'Phúc'), ('00000000-0000-4000-8000-0000000000c8', 'Quân');
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-cls', 'pbt', 'TOPIK');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status) values ('00000000-0000-4000-8000-00000000f004', 'de-cls', 'Đề lớp', '00000000-0000-4000-8000-00000000f002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000f005', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
   '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-cls", "title": "Đề lớp"}, "groups": []}', '{}', '{}', 1, 100, 60, null, false);
insert into public.classes (id, owner_user_id, name, join_code) values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'Lớp sáng', 'CLSAAAA2');
insert into public.class_members (class_id, user_id, role, joined_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'teacher', now() - interval '20 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c2', 'teacher', now() - interval '20 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3', 'student', now() - interval '20 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c4', 'student', now() - interval '20 days');
insert into public.class_member_periods (class_id, user_id, role, joined_via, joined_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'teacher', 'creator', now() - interval '20 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c2', 'teacher', 'teacher', now() - interval '20 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3', 'student', 'code', now() - interval '20 days'),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c4', 'student', 'code', now() - interval '20 days');
insert into public.class_assignments (id, class_id, version_id, mode, max_attempts, grading_policy, created_by, created_at) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '2 days');
delete from public.notifications;

-- 1. A learner joins by the code: both teachers hear it once, merged per class; the learners and the joiner do not. Not part of the badge.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c5');
select public.fc_classes_join_class_by_code('CLSAAAA2');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.member_joined' and recipient_id in ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c2')
  and not counts_badge and not actionable and count = 1 and ref_kind = 'class' and payload ->> 'class_name' = 'Lớp sáng'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.member_joined' and recipient_id in ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000c5')$q$, 0);
-- A second learner joining merges into the unread row; after it was read, the next one starts a new row.
insert into public.class_member_periods (class_id, user_id, role, joined_via) values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c6', 'student', 'link');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c1' and kind = 'class.member_joined' and count = 2$q$, 1);
update public.notifications set read_at = now() where recipient_id = '00000000-0000-4000-8000-0000000000c1';
insert into public.class_member_periods (class_id, user_id, role, joined_via) values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c7', 'student', 'link');
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c1' and kind = 'class.member_joined'$q$, 2);
-- A teacher adding the learner themselves tells nobody (the learner still hears about the open assignment, E22).
delete from public.notifications;
insert into public.class_member_periods (class_id, user_id, role, joined_via) values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c8', 'student', 'teacher');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.member_joined'$q$, 0);

-- 2. A learner hands in a counted attempt: the teachers are told, merged per assignment; a personal attempt, an unfinished one and a second save say nothing.
insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, submitted_at, assignment_id, assignment_status) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-00000000f005', 'practice', 'reading', 'in_progress', now() - interval '2 hours', null, '00000000-0000-4000-8000-0000000000b1', 'counted'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-00000000f005', 'practice', 'reading', 'in_progress', now() - interval '2 hours', null, '00000000-0000-4000-8000-0000000000b1', 'counted'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-00000000f005', 'practice', 'reading', 'submitted', now() - interval '2 hours', now() - interval '1 hour', '00000000-0000-4000-8000-0000000000b1', 'personal');
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_submitted'$q$, 0);
update public.exam_attempts set status = 'submitted', submitted_at = now() where id = '00000000-0000-4000-8000-0000000000d1';
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_submitted' and recipient_id in ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c2')
  and not counts_badge and count = 1 and ref_kind = 'class_assignment' and payload ->> 'exam_title' = 'Đề lớp'$q$, 2);
update public.exam_attempts set submitted_at = now() where id = '00000000-0000-4000-8000-0000000000d1';
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_submitted' and count = 1$q$, 2);
update public.exam_attempts set status = 'submitted', submitted_at = now() where id = '00000000-0000-4000-8000-0000000000d2';
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.attempt_submitted' and count = 2$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000c5') and kind = 'class.attempt_submitted'$q$, 0);

-- 3. The teacher changes the grading rule: the learners who have a counted attempt are told that their score may change; others are not.
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_classes_set_assignment_grading_policy('00000000-0000-4000-8000-0000000000b1', 'latest');
select public.fc_classes_set_assignment_grading_policy('00000000-0000-4000-8000-0000000000b1', 'latest');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.result_ready' and payload ->> 'change' = 'policy'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.result_ready' and recipient_id in ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c4')$q$, 2);

-- 4. The teacher rotates the code: the other teacher is told, the actor and the learners are not, and the code is nowhere in the payload.
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_classes_rotate_class_join_code('00000000-0000-4000-8000-0000000000a1');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.code_rotated' and recipient_id = '00000000-0000-4000-8000-0000000000c2' and payload ->> 'change' = 'code'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications$q$, 1);

-- 5. Archiving tells the learners in the class (L, M and N) and the other teacher, not the person who archived; archiving again and bringing it back say nothing.
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_classes_set_class_archived('00000000-0000-4000-8000-0000000000a1', true);
select public.fc_classes_set_class_archived('00000000-0000-4000-8000-0000000000a1', true);
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.code_rotated' and payload ->> 'change' = 'archived'$q$, 4);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c1'$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c2'$q$, 1);
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_classes_set_class_archived('00000000-0000-4000-8000-0000000000a1', false);
reset role;
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

rollback;
