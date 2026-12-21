-- Attempts tied to a class assignment, checked when the server receives them (WBS-EDU-BE-006; docs/product/features/edu-platform.md §6.4,
-- §6.4.2, E23, E27, AC-07, AC-08, AC-32, AC-36), run by scripts/test-db.sh with every migration applied.
--   ...f1 teacher T   ...f2 learner L (joined long ago)   ...f3 stranger S (never in the class)
--   ...f4 learner M (joins now, after "past" was due)   ...f5 learner N (joined long ago, left 8 days ago)
-- Every call in one transaction sees the same now(), so the test owner moves rows back in time to stand for "earlier".

begin;

create schema t;
-- TPK-KIND (2026-12-08): data made before an exam had one kind (a practice assignment or attempt on what is now a test) is
-- set up by switching the exam's kind around its creation.
create function t.kind(p_version uuid, p_kind text) returns void language sql security definer set search_path = '' as $$
  update public.exams set kind = p_kind where id = p_version or id = (select exam_id from public.exam_versions where id = p_version)
$$;
grant execute on function t.kind(uuid, text) to public;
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
create table t.ids (name text primary key, id uuid);
grant all on table t.ids to public;
create function t.id(p text) returns uuid language sql stable as $$ select id from t.ids where name = p $$;
grant execute on function t.id(text) to public;
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;
-- A mock attempt as the app uploads it; p_assignment null leaves the key out, like an app from before this migration.
create function t.mock(p_attempt uuid, p_version uuid, p_assignment uuid, p_started timestamptz default '2026-11-14T08:00:00Z')
returns jsonb language sql as $$
  select jsonb_build_object('id', p_attempt, 'version_id', p_version, 'mode', 'mock', 'skill', null, 'status', 'in_progress',
      'started_at', p_started, 'deadline_at', p_started + interval '1 hour', 'submitted_at', null, 'last_activity_at', p_started,
      'answers', '[]'::jsonb)
    || case when p_assignment is null then '{}'::jsonb else jsonb_build_object('assignment_id', p_assignment) end
$$;
grant execute on function t.mock(uuid, uuid, uuid, timestamptz) to public;
-- What the server decided for an attempt (read as the test owner).
create function t.decided(p_attempt uuid) returns text language sql security definer as $$
  select concat_ws('|', a.assignment_status, a.assignment_note) from public.exam_attempts a where a.id = p_attempt
$$;
grant execute on function t.decided(uuid) to public;

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000f1', 't@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f2', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f3', 's@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000f5', 'n@example.test', '{}');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000f1', 'Cô Thu'),
  ('00000000-0000-4000-8000-0000000000f2', 'Lan'),
  ('00000000-0000-4000-8000-0000000000f3', 'Sơn'),
  ('00000000-0000-4000-8000-0000000000f4', 'Minh'),
  ('00000000-0000-4000-8000-0000000000f5', 'Nam');

-- A system exam: version 1 no longer in force, version 2 live.
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000f001', 'topik-test', 'pbt', 'TOPIK test');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000f002', '00000000-0000-4000-8000-00000000f001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000f003', '00000000-0000-4000-8000-00000000f002');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-00000000f004', 'de-1', 'Đề 1', '00000000-0000-4000-8000-00000000f002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions,
  total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000f011', '00000000-0000-4000-8000-00000000f004', 1, '00000000-0000-4000-8000-00000000f002',
   '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-1", "title": "Đề 1 (cũ)"}, "groups": []}', '{}', '{}', 1, 1, 60, now(), false),
  ('00000000-0000-4000-8000-00000000f012', '00000000-0000-4000-8000-00000000f004', 2, '00000000-0000-4000-8000-00000000f002',
   '00000000-0000-4000-8000-00000000f003', '{"exam": {"code": "de-1", "title": "Đề 1"}, "groups": []}', '{}', '{}', 1, 1, 60, null, false);
insert into t.ids values
  ('old', '00000000-0000-4000-8000-00000000f011'),
  ('live', '00000000-0000-4000-8000-00000000f012'),
  ('class', null), ('mock1', null), ('mock2', null), ('practice', null), ('past', null), ('scheduled', null), ('revoked', null), ('reopened', null), ('single', null),
  ('a1', '10000000-0000-4000-8000-0000000000a1'), ('a2', '10000000-0000-4000-8000-0000000000a2');

-- 1. Teacher T's class: L and N joined long ago, N left 8 days ago.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp chiều') ->> 'id')::uuid where name = 'class';
end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('class');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f2');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000f5');
select public.fc_classes_join_class_by_code((select code from t.code));
select public.fc_classes_leave_class(t.id('class'));
reset role;
update public.class_member_periods set joined_at = now() - interval '20 days' where class_id = t.id('class') and user_id = '00000000-0000-4000-8000-0000000000f2';
update public.class_members set joined_at = now() - interval '20 days' where class_id = t.id('class') and user_id = '00000000-0000-4000-8000-0000000000f2';
update public.class_member_periods set joined_at = now() - interval '20 days', left_at = now() - interval '8 days'
where class_id = t.id('class') and user_id = '00000000-0000-4000-8000-0000000000f5';

-- 2. The assignments.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock') ->> 'id')::uuid where name = 'mock1';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": 2}') ->> 'id')::uuid where name = 'mock2';
  perform t.kind(t.id('live'), 'practice');
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'practice') ->> 'id')::uuid where name = 'practice';
  perform t.kind(t.id('live'), 'test');
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": null}') ->> 'id')::uuid where name = 'past';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock',
    jsonb_build_object('opens_at', now() + interval '1 day')) ->> 'id')::uuid where name = 'scheduled';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock') ->> 'id')::uuid where name = 'revoked';
  perform public.fc_classes_revoke_class_assignment(t.id('revoked'));
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock') ->> 'id')::uuid where name = 'reopened';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock') ->> 'id')::uuid where name = 'single';
end $$;
reset role;
-- "past" was created 10 days ago (N was still in the class) and was due 5 days ago. "reopened" was created 10 days ago and
-- opened 1 day ago: an offline attempt on it may have started before it opened (§6.4.1).
update public.class_assignments set created_at = now() - interval '10 days', due_at = now() - interval '5 days' where id = t.id('past');
update public.class_assignments set created_at = now() - interval '10 days', opens_at = now() - interval '1 day' where id = t.id('reopened');
set local role authenticated;

-- 3. A matching attempt is counted; the server stamps when it received it.
select t.as_user('00000000-0000-4000-8000-0000000000f2');
do $$ begin
  assert public.fc_exams_save_attempt(t.mock(t.id('a1'), t.id('live'), t.id('mock1'), '2026-11-14T09:00:00Z')) = 'saved', 'a1 saved';
  assert t.decided(t.id('a1')) = 'counted', format('a1 counted, got %s', t.decided(t.id('a1')));
end $$;

-- 4. AC-36, AC-08: a second offline attempt on the one-slot mock arrives later although it started earlier on the device.
-- It is stored, as personal; the first one stays counted.
do $$ begin
  assert public.fc_exams_save_attempt(t.mock(t.id('a2'), t.id('live'), t.id('mock1'), '2026-11-14T07:00:00Z')) = 'saved', 'a2 saved';
  assert t.decided(t.id('a2')) = 'personal|no_attempts_left', format('a2 personal, got %s', t.decided(t.id('a2')));
  assert t.decided(t.id('a1')) = 'counted', 'a1 stays counted';
end $$;

-- 5. Uploading again is idempotent: no second slot, nothing changes, whatever the upload says about the assignment.
do $$
declare v_closed jsonb := jsonb_build_object('status', 'submitted', 'submitted_at', '2026-11-14T09:30:00Z');
begin
  assert public.fc_exams_save_attempt(t.mock(t.id('a1'), t.id('live'), t.id('mock1'), '2026-11-14T09:00:00Z')) = 'saved', 'a1 again';
  assert public.fc_exams_save_attempt(t.mock(t.id('a1'), t.id('live'), null, '2026-11-14T09:00:00Z') || v_closed) = 'saved', 'a1 closed by an older app';
  assert public.fc_exams_save_attempt(t.mock(t.id('a1'), t.id('live'), t.id('practice'), '2026-11-14T09:00:00Z') || v_closed) = 'closed', 'a1 is closed';
  assert public.fc_exams_save_attempt(t.mock(t.id('a2'), t.id('live'), t.id('mock2'), '2026-11-14T07:00:00Z')) = 'saved', 'a2 again, another assignment';
  assert t.decided(t.id('a1')) = 'counted' and t.decided(t.id('a2')) = 'personal|no_attempts_left', 'decisions unchanged';
end $$;
reset role;
do $$ begin
  assert (select assignment_id from public.exam_attempts where id = t.id('a1')) = t.id('mock1'), 'a1 keeps its assignment';
  assert (select assignment_id from public.exam_attempts where id = t.id('a2')) = t.id('mock1'), 'a2 keeps its assignment';
  assert (select count(*) from public.exam_attempts where assignment_id = t.id('mock1') and assignment_status = 'counted') = 1, 'one slot taken';
  assert (select received_at from public.exam_attempts where id = t.id('a1')) < (select received_at from public.exam_attempts where id = t.id('a2')),
    'a1 was received first';
end $$;
set local role authenticated;

-- 6. Two slots: the first two attempts in receive order are counted, the third is personal.
do $$ begin
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000b1', t.id('live'), t.id('mock2')));
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000b2', t.id('live'), t.id('mock2')));
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000b3', t.id('live'), t.id('mock2')));
  assert t.decided('10000000-0000-4000-8000-0000000000b1') = 'counted', 'b1 counted';
  assert t.decided('10000000-0000-4000-8000-0000000000b2') = 'counted', 'b2 counted';
  assert t.decided('10000000-0000-4000-8000-0000000000b3') = 'personal|no_attempts_left', 'b3 personal';
end $$;

-- 7. AC-07: the wrong version; AC-32: the wrong mode. Stored as personal with the reason; no slot taken.
do $$ begin
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000c1', t.id('old'), t.id('mock2')));
  assert t.decided('10000000-0000-4000-8000-0000000000c1') = 'personal|version_mismatch', format('c1 got %s', t.decided('10000000-0000-4000-8000-0000000000c1'));
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000c2', t.id('live'), t.id('practice')));
  assert t.decided('10000000-0000-4000-8000-0000000000c2') = 'personal|mode_mismatch', format('c2 got %s', t.decided('10000000-0000-4000-8000-0000000000c2'));
  -- Unlimited practice still counts a practice attempt: shown with "past" (unlimited mock) below; and an unknown assignment.
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000c3', t.id('live'), gen_random_uuid()));
  assert t.decided('10000000-0000-4000-8000-0000000000c3') = 'personal|assignment_not_found', 'c3 unknown assignment';
end $$;
reset role;
do $$ begin
  assert (select assignment_id from public.exam_attempts where id = '10000000-0000-4000-8000-0000000000c3') is null, 'no link to a missing assignment';
end $$;
set local role authenticated;

-- 8. Unlimited slots: L counts every attempt on "past" (granted, late work is still received, §6.4 item 5).
do $$ begin
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000d1', t.id('live'), t.id('past')));
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000d2', t.id('live'), t.id('past')));
  assert t.decided('10000000-0000-4000-8000-0000000000d1') = 'counted' and t.decided('10000000-0000-4000-8000-0000000000d2') = 'counted', 'unlimited';
end $$;

-- 9. Not granted (§6.3, AC-07): never in the class; joined after the due date; left (and its period ended).
select t.as_user('00000000-0000-4000-8000-0000000000f3');
do $$ begin
  assert public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000e1', t.id('live'), t.id('mock1'))) = 'saved', 'stranger stored';
  assert t.decided('10000000-0000-4000-8000-0000000000e1') = 'personal|not_assigned', 'stranger not assigned';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000f4');
select public.fc_classes_join_class_by_code((select code from t.code));
do $$ begin
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000e2', t.id('live'), t.id('past')));
  assert t.decided('10000000-0000-4000-8000-0000000000e2') = 'personal|not_assigned', 'joined after due';
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000e3', t.id('live'), t.id('mock1')));
  assert t.decided('10000000-0000-4000-8000-0000000000e3') = 'counted', 'joined while open: counted';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000f5');
do $$ begin
  -- N's old period granted "past" but ended before the server received this: it may have started before (§6.4.1).
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000e4', t.id('live'), t.id('past')));
  assert t.decided('10000000-0000-4000-8000-0000000000e4') = 'pending_verification|left_class', format('left got %s', t.decided('10000000-0000-4000-8000-0000000000e4'));
  -- mock1 was created after N left: never granted.
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000e5', t.id('live'), t.id('mock1')));
  assert t.decided('10000000-0000-4000-8000-0000000000e5') = 'personal|not_assigned', 'left before it was assigned';
end $$;

-- 10. Not open yet (received before opens_at: surely started before) is personal. Revoked, and opened after it was
-- assigned, leave the start uncertain (§6.4.1): pending_verification.
select t.as_user('00000000-0000-4000-8000-0000000000f2');
do $$ begin
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f1', t.id('live'), t.id('revoked')));
  assert t.decided('10000000-0000-4000-8000-0000000000f1') = 'pending_verification|revoked', 'revoked';
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f2', t.id('live'), t.id('scheduled')));
  assert t.decided('10000000-0000-4000-8000-0000000000f2') = 'personal|not_open', 'not open';
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f3', t.id('live'), t.id('reopened')));
  assert t.decided('10000000-0000-4000-8000-0000000000f3') = 'pending_verification|opened_after_assigned', 'opened after assigned';
end $$;

-- 11. Backward compatibility: an attempt without an assignment has none, and still gets its receive time.
do $$ begin
  assert public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f4', t.id('live'), null)) = 'saved', 'plain attempt';
  assert t.decided('10000000-0000-4000-8000-0000000000f4') = '', 'no assignment status';
end $$;

-- 12. Another learner cannot save into L's attempt, with or without an assignment; signed out gets nothing.
select t.as_user('00000000-0000-4000-8000-0000000000f4');
select t.expect_error(format('select public.fc_exams_save_attempt(%L)', t.mock(t.id('a1'), t.id('live'), t.id('mock1'))), '42501');
select t.expect_error(format('select public.fc_exams_save_attempt(%L)', t.mock('10000000-0000-4000-8000-0000000000b1', t.id('live'), null)), '42501');
select set_config('request.jwt.claim.sub', '', true);
select t.expect_error(format('select public.fc_exams_save_attempt(%L)', t.mock(gen_random_uuid(), t.id('live'), t.id('mock1'))), '42501');

-- 13. The table and the helpers stay out of reach of clients.
select t.as_user('00000000-0000-4000-8000-0000000000f2');
select t.expect_error($$select assignment_id from public.exam_attempts$$, '42501');
select t.expect_error(format('select public.fc_exams_decide_attempt_assignment(%L, %L, %L, %L, now(), null, null)',
  t.id('mock1'), '00000000-0000-4000-8000-0000000000f2', t.id('live'), 'mock'), '42501');
reset role;

-- 14. The assignment and the receive time never change once stored (§6.4 item 1, AC-07); the receive time is the server's.
do $$ begin
  perform t.expect_error(format('update public.exam_attempts set assignment_id = %L where id = %L', t.id('mock2'), t.id('a1')), '23514');
  perform t.expect_error(format('update public.exam_attempts set assignment_id = null where id = %L', t.id('a1')), '23514');
  perform t.expect_error(format('update public.exam_attempts set assignment_id = %L where id = %L', t.id('mock1'), '10000000-0000-4000-8000-0000000000f4'), '23514');
  perform t.expect_error(format('update public.exam_attempts set received_at = now() - interval ''1 day'' where id = %L', t.id('a1')), '23514');
  insert into public.exam_attempts (id, user_id, version_id, mode, deadline_at, received_at)
  values ('10000000-0000-4000-8000-0000000000f5', '00000000-0000-4000-8000-0000000000f2', t.id('live'), 'mock', now() + interval '1 hour', '2000-01-01');
  assert (select received_at from public.exam_attempts where id = '10000000-0000-4000-8000-0000000000f5') > '2026-01-01', 'received_at is the server clock';
  -- Other columns still change as before.
  update public.exam_attempts set last_activity_at = now() where id = t.id('a2');
end $$;

-- 15. An archived class: a new attempt waits for a teacher, and holds no slot. Every slot taken already decides: personal.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_classes_set_class_archived(t.id('class'), true);
select t.as_user('00000000-0000-4000-8000-0000000000f2');
do $$ begin
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f6', t.id('live'), t.id('past')));
  assert t.decided('10000000-0000-4000-8000-0000000000f6') = 'pending_verification|class_archived', 'archived';
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f7', t.id('live'), t.id('single')));
  assert t.decided('10000000-0000-4000-8000-0000000000f7') = 'pending_verification|class_archived', 'archived, one slot';
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f8', t.id('live'), t.id('mock1')));
  assert t.decided('10000000-0000-4000-8000-0000000000f8') = 'personal|no_attempts_left', 'no slot left wins over pending';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select public.fc_classes_set_class_archived(t.id('class'), false);
select t.as_user('00000000-0000-4000-8000-0000000000f2');
do $$ begin
  -- The pending attempt did not take the one slot of "single".
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000f9', t.id('live'), t.id('single')));
  assert t.decided('10000000-0000-4000-8000-0000000000f9') = 'counted', format('slot free after pending, got %s', t.decided('10000000-0000-4000-8000-0000000000f9'));
  perform public.fc_exams_save_attempt(t.mock('10000000-0000-4000-8000-0000000000fa', t.id('live'), t.id('single')));
  assert t.decided('10000000-0000-4000-8000-0000000000fa') = 'personal|no_attempts_left', 'then the slot is taken';
  assert t.decided('10000000-0000-4000-8000-0000000000f7') = 'pending_verification|class_archived', 'the pending one is unchanged';
end $$;
reset role;

-- 16. Deleting the class (its teacher's account) keeps the learners' attempts, without the link.
do $$ begin
  delete from public.classes where id = t.id('class');
  assert (select count(*) from public.exam_attempts where user_id = '00000000-0000-4000-8000-0000000000f2') >= 10, 'attempts kept';
  assert not exists (select 1 from public.exam_attempts where assignment_id is not null), 'links cleared';
  assert (select assignment_status from public.exam_attempts where id = t.id('a1')) = 'counted', 'status kept as history';
  assert (select assignment_status from public.exam_attempts where id = '10000000-0000-4000-8000-0000000000f7') = 'pending_verification', 'pending kept';
end $$;

rollback;
select 'assignment-attempts: ok';
