-- The time-based job and class.assignment_due (WBS-NTF-BE-006, migration 20261123070000_notification_due_job.sql; docs/product/features/notifications.md
-- section 7.3, AC-N15). Run by scripts/test-db.sh with every migration applied.
--   ...c1 teacher   ...c3 learner L   ...c4 learner M   ...c5 learner N (already counted)   ...c6 learner K (left the class)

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
  ('00000000-0000-4000-8000-0000000000c1', 't@example.test', '{}'), ('00000000-0000-4000-8000-0000000000c3', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c4', 'm@example.test', '{}'), ('00000000-0000-4000-8000-0000000000c5', 'n@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000c6', 'k@example.test', '{}');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c1', 'teacher');
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-due', 'pbt', 'TOPIK');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status) values ('00000000-0000-4000-8000-00000000f004', 'de-due', 'Đề hạn', '00000000-0000-4000-8000-00000000f002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000f005', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
   '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-due", "title": "Đề hạn"}, "groups": []}', '{}', '{}', 1, 100, 60, null, false);

insert into public.classes (id, owner_user_id, name, join_code, archived_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 'Lớp sáng', 'DUEAAAA2', null),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000c1', 'Lớp cũ', 'DUEBBBB3', now());
insert into public.class_members (class_id, user_id, role, joined_at, left_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3', 'student', now() - interval '20 days', null),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c4', 'student', now() - interval '20 days', null),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c5', 'student', now() - interval '20 days', null),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c6', 'student', now() - interval '20 days', now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000c3', 'student', now() - interval '20 days', null);
insert into public.class_member_periods (class_id, user_id, role, joined_via, joined_at, left_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c3', 'student', 'code', now() - interval '20 days', null),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c4', 'student', 'code', now() - interval '20 days', null),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c5', 'student', 'code', now() - interval '20 days', null),
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c6', 'student', 'code', now() - interval '20 days', now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000c3', 'student', 'code', now() - interval '20 days', null);

-- b1 due in 10 hours, b2 due in 3 days, b3 fell due 2 hours ago, b4 fell due 3 days ago, b5 revoked (due in 5 h), b6 in the archived class (due in 5 h),
-- b7 not open yet (due in 5 h, opens in 2 h), b8 for M only (due in 6 h).
insert into public.class_assignments (id, class_id, version_id, mode, scope, max_attempts, grading_policy, created_by, created_at, due_at, opens_at, revoked_at) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 'class', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '3 days', now() + interval '10 hours', null, null),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 'class', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '3 days', now() + interval '3 days', null, null),
  ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 'class', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '5 days', now() - interval '2 hours', null, null),
  ('00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 'class', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '9 days', now() - interval '3 days', null, null),
  ('00000000-0000-4000-8000-0000000000b5', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 'class', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '3 days', now() + interval '5 hours', null, now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000000b6', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-00000000f005', 'practice', 'class', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '3 days', now() + interval '5 hours', null, null),
  ('00000000-0000-4000-8000-0000000000b7', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 'class', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '3 days', now() + interval '5 hours', now() + interval '2 hours', null),
  ('00000000-0000-4000-8000-0000000000b8', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-00000000f005', 'practice', 'targets', 3, 'highest', '00000000-0000-4000-8000-0000000000c1', now() - interval '3 days', now() + interval '6 hours', null, null);
insert into public.class_assignment_targets (assignment_id, user_id, added_at) values
  ('00000000-0000-4000-8000-0000000000b8', '00000000-0000-4000-8000-0000000000c4', now() - interval '3 days');
-- N has already done b1 and b3 (counted); L has a pending attempt on b3.
insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, submitted_at, assignment_id, assignment_status) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-00000000f005', 'practice', 'reading', 'submitted', now() - interval '5 hours', now() - interval '4 hours', '00000000-0000-4000-8000-0000000000b1', 'counted'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-00000000f005', 'practice', 'reading', 'submitted', now() - interval '6 hours', now() - interval '5 hours', '00000000-0000-4000-8000-0000000000b3', 'counted'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-00000000f005', 'practice', 'reading', 'submitted', now() - interval '6 hours', now() - interval '5 hours', '00000000-0000-4000-8000-0000000000b3', 'pending_verification');
delete from public.notifications;

-- 1. The first run: b1 'soon' for L and M (N did it); b3 'overdue' for M (L's attempt is pending, N did it); b8 'soon' for M only.
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 4);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_due'$q$, 4);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_due' and recipient_id = '00000000-0000-4000-8000-0000000000c3' and payload ->> 'phase' = 'soon' and ref_id = '00000000-0000-4000-8000-0000000000b1'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_due' and recipient_id = '00000000-0000-4000-8000-0000000000c4' and payload ->> 'phase' = 'soon'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_due' and recipient_id = '00000000-0000-4000-8000-0000000000c4' and payload ->> 'phase' = 'overdue' and ref_id = '00000000-0000-4000-8000-0000000000b3'$q$, 1);
-- Nobody else: not N (done), not K (left), not for the far, old, revoked, archived-class or not-yet-open assignments, not the teacher.
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-0000000000c6')$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where ref_id in ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-0000000000b5', '00000000-0000-4000-8000-0000000000b6', '00000000-0000-4000-8000-0000000000b7')$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_due' and category = 'class' and counts_badge and not actionable and payload ->> 'class_name' = 'Lớp sáng' and payload ->> 'exam_title' = 'Đề hạn'$q$, 4);

-- 2. Idempotent (AC-N15): a second run, and a run a few minutes later, create nothing; a read row is not created again either.
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 0);
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '15 minutes')$q$, 0);
update public.notifications set read_at = now();
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 0);
select t.expect_count($q$select count(*) from public.notifications where kind = 'class.assignment_due'$q$, 4);

-- 3. Time moves on. 11 hours later b1 has fallen due and L, M are still not done (2 'overdue'), b8 has fallen due for M (1), and b7, which opened
-- meanwhile, has fallen due for L, M and N (3); b3 is already notified; b2 is not in its window yet.
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '11 hours')$q$, 6);
select t.expect_count($q$select count(*) from public.notifications where payload ->> 'phase' = 'overdue' and ref_id = '00000000-0000-4000-8000-0000000000b1'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where payload ->> 'phase' = 'overdue' and ref_id = '00000000-0000-4000-8000-0000000000b7'$q$, 3);
select t.expect_count($q$select count(*) from public.notifications where payload ->> 'phase' = 'soon' and ref_id = '00000000-0000-4000-8000-0000000000b2'$q$, 0);
-- 2 days 12 hours later b2 is due in 12 hours: L, M and N (none has done it) get 'soon'.
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '2 days 12 hours')$q$, 3);
select t.expect_count($q$select count(*) from public.notifications where payload ->> 'phase' = 'soon' and ref_id = '00000000-0000-4000-8000-0000000000b2'$q$, 3);

-- 4. The window is a setting; a learner who switched the Lớp group off is not notified; the job cannot be called from the API.
update public.app_settings set value = '1' where key = 'notifications.assignment_due_hours';
delete from public.notifications;
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 0);
update public.app_settings set value = '24' where key = 'notifications.assignment_due_hours';
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c3', 'notifications.categories', '{"class": false}');
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 3);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c3'$q$, 0);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000c1', true);
do $$ begin
  begin
    perform public.fc_notifications_emit_due_notifications();
    raise exception 'an authenticated caller ran the job';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
