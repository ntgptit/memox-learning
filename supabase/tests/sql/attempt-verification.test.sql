-- Online registration of an assignment attempt, start-time verification and the teacher's decision on a pending attempt
-- (WBS-EDU-BE-007; docs/product/features/edu-platform.md §6.4.1, E31, E32, AC-10, AC-11, AC-20, AC-21, AC-30), run by scripts/test-db.sh with
-- every migration applied.
--   ...e1 teacher T   ...e2 learner L (joined long ago)   ...e3 stranger S   ...e4 learner K (joined long ago, leaves below)
--   ...e5 teacher U of another class
-- Every call in one transaction sees the same now(), so the test owner moves rows back in time to stand for "earlier".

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
create table t.ids (name text primary key, id uuid);
grant all on table t.ids to public;
create function t.id(p text) returns uuid language sql stable as $$ select id from t.ids where name = p $$;
grant execute on function t.id(text) to public;
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;
-- A mock attempt as the app uploads it, with the times the device reports.
create function t.mock(p_attempt uuid, p_assignment uuid, p_started timestamptz default '2026-11-14T08:00:00Z',
  p_server_time timestamptz default null)
returns jsonb language sql as $$
  select jsonb_build_object('id', p_attempt, 'version_id', '00000000-0000-4000-8000-00000000e012', 'mode', 'mock', 'skill', null,
      'status', 'in_progress', 'started_at', p_started, 'deadline_at', p_started + interval '1 hour', 'submitted_at', null,
      'last_activity_at', p_started, 'answers', '[]'::jsonb, 'assignment_id', p_assignment)
    || case when p_server_time is null then '{}'::jsonb else jsonb_build_object('started_server_time', p_server_time) end
$$;
grant execute on function t.mock(uuid, uuid, timestamptz, timestamptz) to public;
create function t.decided(p_attempt uuid) returns text language sql security definer as $$
  select concat_ws('|', a.assignment_status, a.assignment_note) from public.exam_attempts a where a.id = p_attempt
$$;
grant execute on function t.decided(uuid) to public;
-- Attempt ids: t.a('r1') is always the same uuid.
create function t.a(p text) returns uuid language sql immutable as $$ select md5('attempt:' || p)::uuid $$;
grant execute on function t.a(text) to public;

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000e1', 't@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e2', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e3', 's@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e4', 'k@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000e5', 'u@example.test', '{}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'teacher'), ('00000000-0000-4000-8000-0000000000e5', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000e1', 'Cô Thu'),
  ('00000000-0000-4000-8000-0000000000e2', 'Lan'),
  ('00000000-0000-4000-8000-0000000000e3', 'Sơn'),
  ('00000000-0000-4000-8000-0000000000e4', 'Khoa'),
  ('00000000-0000-4000-8000-0000000000e5', 'Thầy Uy');

insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000e001', 'topik-verify', 'pbt', 'TOPIK verify');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-00000000e001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-00000000e002');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-00000000e004', 'de-verify', 'Đề xác minh', '00000000-0000-4000-8000-00000000e002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions,
  total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000e012', '00000000-0000-4000-8000-00000000e004', 1, '00000000-0000-4000-8000-00000000e002',
   '00000000-0000-4000-8000-00000000e003', '{"exam": {"code": "de-verify", "title": "Đề xác minh"}, "groups": []}', '{}', '{}', 1, 1, 60, null, false);
insert into t.ids values
  ('live', '00000000-0000-4000-8000-00000000e012'),
  ('class', null), ('other_class', null),
  ('open1', null), ('rev', null), ('leave', null), ('reopened', null), ('scheduled', null), ('one', null), ('two', null), ('arch', null);

-- 1. T's class with L and K (both joined 20 days ago); U's class.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp sáng') ->> 'id')::uuid where name = 'class';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e5');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp của U') ->> 'id')::uuid where name = 'other_class';
end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('class');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
update public.class_member_periods set joined_at = now() - interval '20 days'
where class_id = t.id('class') and user_id in ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000e4');

-- 2. The assignments (mock, on the live version).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock') ->> 'id')::uuid where name = 'open1';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": null}') ->> 'id')::uuid where name = 'rev';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": null}') ->> 'id')::uuid where name = 'leave';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": null}') ->> 'id')::uuid where name = 'reopened';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock',
    jsonb_build_object('opens_at', now() + interval '1 day', 'max_attempts', null)) ->> 'id')::uuid where name = 'scheduled';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock') ->> 'id')::uuid where name = 'one';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": 2}') ->> 'id')::uuid where name = 'two';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": null}') ->> 'id')::uuid where name = 'arch';
end $$;
reset role;
-- "leave" was created yesterday (K leaves below, after it). "reopened", "one" and "two" were created 10 days ago and opened
-- yesterday: an offline attempt on them may have started before they opened (§6.4.1).
update public.class_assignments set created_at = now() - interval '1 day' where id = t.id('leave');
update public.class_assignments set created_at = now() - interval '10 days', opens_at = now() - interval '1 day'
where id in (t.id('reopened'), t.id('one'), t.id('two'));
set local role authenticated;

-- 3. Positive: registered online while assigned and open, uploaded later: counted. registered_at moves onto the attempt.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$
declare v_reg jsonb;
begin
  v_reg := public.fc_classes_register_assignment_attempt(t.a('r1'), t.id('open1'));
  assert v_reg ->> 'note' is null and (v_reg ->> 'registered_at') is not null, format('r1 registered, got %s', v_reg);
  -- Registering again returns the same registration.
  assert public.fc_classes_register_assignment_attempt(t.a('r1'), t.id('open1')) = v_reg, 'idempotent';
  assert public.fc_exams_save_attempt(t.mock(t.a('r1'), t.id('open1'))) = 'saved', 'r1 saved';
  assert t.decided(t.a('r1')) = 'counted', format('r1 counted, got %s', t.decided(t.a('r1')));
end $$;
reset role;
do $$ begin
  assert (select registered_at from public.exam_attempts where id = t.a('r1')) is not null, 'registered_at copied';
  assert (select registered_at < received_at from public.exam_attempts where id = t.a('r1')), 'registered before received';
  assert not exists (select 1 from public.exam_attempt_registrations where attempt_id = t.a('r1')), 'registration consumed';
end $$;
set local role authenticated;

-- 4. Registration refused for anyone the assignment never concerned, for another learner's attempt id, for an attempt already
-- received, and for an attempt id registered for another assignment.
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_error(format('select public.fc_classes_register_assignment_attempt(%L, %L)', t.a('s1'), t.id('open1')), 'P0002');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error(format('select public.fc_classes_register_assignment_attempt(%L, %L)', t.a('s2'), gen_random_uuid()), 'P0002');
select t.expect_error(format('select public.fc_classes_register_assignment_attempt(%L, %L)', t.a('r1'), t.id('open1')), '23514');
select public.fc_classes_register_assignment_attempt(t.a('z1'), t.id('rev'));
select t.expect_error(format('select public.fc_classes_register_assignment_attempt(%L, %L)', t.a('z1'), t.id('reopened')), '23514');
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select t.expect_error(format('select public.fc_classes_register_assignment_attempt(%L, %L)', t.a('z1'), t.id('rev')), '42501');
select t.expect_error(format('select public.fc_classes_register_assignment_attempt(%L, %L)', t.a('r1'), t.id('open1')), '42501');
select set_config('request.jwt.claim.sub', '', true);
select t.expect_error(format('select public.fc_classes_register_assignment_attempt(%L, %L)', t.a('s3'), t.id('open1')), '42501');

-- 5. AC-11 and AC-10: registered before the revoke → counted although uploaded after it; registered after the revoke →
-- personal; no registration → pending_verification, whatever time the device reports (AC-30).
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('ra'), t.id('rev')) ->> 'note' is null, 'ra registered before the revoke';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_classes_revoke_class_assignment(t.id('rev'));
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('rb'), t.id('rev')) ->> 'note' = 'revoked', 'rb registered after the revoke';
  perform public.fc_exams_save_attempt(t.mock(t.a('ra'), t.id('rev')));
  assert t.decided(t.a('ra')) = 'counted', format('AC-11 registered before revoke, got %s', t.decided(t.a('ra')));
  perform public.fc_exams_save_attempt(t.mock(t.a('rb'), t.id('rev')));
  assert t.decided(t.a('rb')) = 'personal|revoked', format('AC-10 registered after revoke, got %s', t.decided(t.a('rb')));
  perform public.fc_exams_save_attempt(t.mock(t.a('rc'), t.id('rev'), now() - interval '2 days', now() - interval '2 days'));
  assert t.decided(t.a('rc')) = 'pending_verification|revoked', format('AC-10 offline, got %s', t.decided(t.a('rc')));
  -- z1 was registered before the revoke too, but uploaded for another assignment: that registration does not count there.
  perform public.fc_exams_save_attempt(t.mock(t.a('z1'), t.id('reopened')));
  assert t.decided(t.a('z1')) = 'pending_verification|opened_after_assigned', format('z1 got %s', t.decided(t.a('z1')));
end $$;
reset role;
do $$ begin
  assert (select started_server_time from public.exam_attempts where id = t.a('rc')) = now() - interval '2 days', 'device time stored, display only';
  assert (select registered_at from public.exam_attempts where id = t.a('rc')) is null, 'rc not registered';
  assert (select registered_at from public.exam_attempts where id = t.a('z1')) is null, 'z1 registration not used';
end $$;
set local role authenticated;

-- 6. AC-11 for leaving: K registered before leaving → counted; offline → pending; a registration after leaving is refused
-- (left_class), and the attempt uploaded with it is personal.
select t.as_user('00000000-0000-4000-8000-0000000000e4');
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('ka'), t.id('leave')) ->> 'note' is null, 'ka registered';
  perform public.fc_classes_leave_class(t.id('class'));
  assert public.fc_classes_register_assignment_attempt(t.a('kc'), t.id('leave')) ->> 'note' = 'left_class', 'kc refused after leaving';
  perform public.fc_exams_save_attempt(t.mock(t.a('ka'), t.id('leave')));
  assert t.decided(t.a('ka')) = 'counted', format('ka got %s', t.decided(t.a('ka')));
  perform public.fc_exams_save_attempt(t.mock(t.a('kb'), t.id('leave')));
  assert t.decided(t.a('kb')) = 'pending_verification|left_class', format('kb got %s', t.decided(t.a('kb')));
  perform public.fc_exams_save_attempt(t.mock(t.a('kc'), t.id('leave')));
  assert t.decided(t.a('kc')) = 'personal|left_class', format('kc got %s', t.decided(t.a('kc')));
end $$;

-- 7. AC-20 and AC-30 (the negative scenario of BE-007): opened after it was assigned. Offline attempts are pending whatever
-- the device says, a started time before opens_at or one that looks valid; registered after it opened → counted.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  perform public.fc_exams_save_attempt(t.mock(t.a('o1'), t.id('reopened'), now() - interval '2 days', now() - interval '2 days'));
  assert t.decided(t.a('o1')) = 'pending_verification|opened_after_assigned', format('o1 got %s', t.decided(t.a('o1')));
  perform public.fc_exams_save_attempt(t.mock(t.a('o2'), t.id('reopened'), now() - interval '1 hour', now() - interval '1 hour'));
  assert t.decided(t.a('o2')) = 'pending_verification|opened_after_assigned', format('AC-30 o2 got %s', t.decided(t.a('o2')));
  perform public.fc_classes_register_assignment_attempt(t.a('o3'), t.id('reopened'));
  perform public.fc_exams_save_attempt(t.mock(t.a('o3'), t.id('reopened'), now() - interval '2 days', now() - interval '2 days'));
  assert t.decided(t.a('o3')) = 'counted', format('o3 registered after it opened, got %s', t.decided(t.a('o3')));
end $$;

-- 8. Registered before it opened: refused (not_open). Received before it opened → personal; received after it opened, the
-- registration still says it started before → personal; the same upload without a registration would have been counted.
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('sa'), t.id('scheduled')) ->> 'note' = 'not_open', 'sa not open';
  assert public.fc_classes_register_assignment_attempt(t.a('sb'), t.id('scheduled')) ->> 'note' = 'not_open', 'sb not open';
  perform public.fc_exams_save_attempt(t.mock(t.a('sa'), t.id('scheduled')));
  assert t.decided(t.a('sa')) = 'personal|not_open', format('sa got %s', t.decided(t.a('sa')));
end $$;
reset role;
update public.class_assignments set opens_at = now() - interval '1 hour' where id = t.id('scheduled');
set local role authenticated;
do $$ begin
  perform public.fc_exams_save_attempt(t.mock(t.a('sb'), t.id('scheduled'), now(), now() + interval '1 hour'));
  assert t.decided(t.a('sb')) = 'personal|not_open', format('sb got %s', t.decided(t.a('sb')));
  perform public.fc_exams_save_attempt(t.mock(t.a('sc'), t.id('scheduled')));
  assert t.decided(t.a('sc')) = 'counted', format('sc got %s', t.decided(t.a('sc')));
end $$;

-- 9. Slots and approval: "Tính" with no slot left → personal|no_attempts_left, the counted attempt stays; with a free slot →
-- counted, and the next one finds every slot taken.
do $$ begin
  perform public.fc_exams_save_attempt(t.mock(t.a('p1'), t.id('one')));
  assert t.decided(t.a('p1')) = 'pending_verification|opened_after_assigned', 'p1 pending';
  perform public.fc_classes_register_assignment_attempt(t.a('p2'), t.id('one'));
  perform public.fc_exams_save_attempt(t.mock(t.a('p2'), t.id('one')));
  assert t.decided(t.a('p2')) = 'counted', 'p2 takes the slot the pending one did not hold';
  perform public.fc_exams_save_attempt(t.mock(t.a('q1'), t.id('two')));
  perform public.fc_classes_register_assignment_attempt(t.a('q2'), t.id('two'));
  perform public.fc_exams_save_attempt(t.mock(t.a('q2'), t.id('two')));
  assert t.decided(t.a('q1')) = 'pending_verification|opened_after_assigned' and t.decided(t.a('q2')) = 'counted', 'q1 pending, q2 counted';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$
declare v_out jsonb;
begin
  v_out := public.fc_exams_decide_pending_attempt(t.a('p1'), 'count');
  assert v_out ->> 'assignment_status' = 'personal' and v_out ->> 'assignment_note' = 'no_attempts_left', format('p1 got %s', v_out);
  assert t.decided(t.a('p2')) = 'counted', 'approving never displaces a counted attempt';
  v_out := public.fc_exams_decide_pending_attempt(t.a('q1'), 'count', '  Bắt đầu sau giờ mở, đã kiểm  ');
  assert v_out ->> 'assignment_status' = 'counted' and v_out ->> 'assignment_note' is null, format('q1 got %s', v_out);
  assert v_out ->> 'verified_by' = '00000000-0000-4000-8000-0000000000e1' and v_out ->> 'verified_at' is not null, 'verifier recorded';
  assert v_out ->> 'verification_note' = 'Bắt đầu sau giờ mở, đã kiểm', 'note trimmed';
  -- AC-11, second half: the offline attempt on the revoked assignment, approved.
  assert public.fc_exams_decide_pending_attempt(t.a('rc'), 'count') ->> 'assignment_status' = 'counted', 'rc counted by the teacher';
  -- AC-21: "Không tính".
  v_out := public.fc_exams_decide_pending_attempt(t.a('o1'), 'personal', 'Bắt đầu trước giờ mở');
  assert v_out ->> 'assignment_status' = 'personal' and v_out ->> 'assignment_note' = 'teacher_rejected', format('o1 got %s', v_out);
  -- Decided once.
  perform t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', t.a('o1'), 'count'), '23514');
  perform t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', t.a('r1'), 'personal'), '23514');
  perform t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', t.a('o2'), 'maybe'), '22023');
  perform t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L, %L)', t.a('o2'), 'count', repeat('x', 501)), '23514');
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  perform public.fc_classes_register_assignment_attempt(t.a('q3'), t.id('two'));
  perform public.fc_exams_save_attempt(t.mock(t.a('q3'), t.id('two')));
  assert t.decided(t.a('q3')) = 'personal|no_attempts_left', format('q3 got %s', t.decided(t.a('q3')));
end $$;

-- 10. Only a teacher of the class decides: the teacher of another class, the learner, a stranger get 42501; so does an
-- attempt without an assignment or one that does not exist.
select t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', t.a('o2'), 'count'), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e5');
select t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', t.a('o2'), 'count'), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', t.a('o2'), 'count'), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_error(format('select public.fc_exams_decide_pending_attempt(%L, %L)', gen_random_uuid(), 'count'), '42501');
reset role;
do $$ begin
  assert t.decided(t.a('o2')) = 'pending_verification|opened_after_assigned', 'o2 still pending';
  -- One audit row per decision, by the teacher, with the reason.
  assert (select count(*) from public.admin_audit_logs where action = 'assignment.attempt_verified') = 4, 'four decisions audited';
  assert (select actor_id from public.admin_audit_logs where action = 'assignment.attempt_verified' and target_id = t.a('o1')::text)
    = '00000000-0000-4000-8000-0000000000e1', 'actor is the teacher';
  assert (select reason || '|' || (after ->> 'status') || '|' || (before ->> 'note') from public.admin_audit_logs
    where action = 'assignment.attempt_verified' and target_id = t.a('o1')::text) = 'Bắt đầu trước giờ mở|personal|opened_after_assigned', 'audit content';
  assert (select after ->> 'note' from public.admin_audit_logs
    where action = 'assignment.attempt_verified' and target_id = t.a('p1')::text) = 'no_attempts_left', 'no slot audited';
end $$;
set local role authenticated;

-- 11. An archived class: registered before the archive → counted; offline → pending; its teacher can still decide.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_classes_register_assignment_attempt(t.a('aa'), t.id('arch'));
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_classes_set_class_archived(t.id('class'), true);
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert public.fc_classes_register_assignment_attempt(t.a('ac'), t.id('arch')) ->> 'note' = 'class_archived', 'ac refused';
  perform public.fc_exams_save_attempt(t.mock(t.a('aa'), t.id('arch')));
  assert t.decided(t.a('aa')) = 'counted', format('aa got %s', t.decided(t.a('aa')));
  perform public.fc_exams_save_attempt(t.mock(t.a('ab'), t.id('arch')));
  assert t.decided(t.a('ab')) = 'pending_verification|class_archived', format('ab got %s', t.decided(t.a('ab')));
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  assert public.fc_exams_decide_pending_attempt(t.a('ab'), 'count') ->> 'assignment_status' = 'counted', 'decided in an archived class';
end $$;

-- 12. The registrations and the internal decision stay out of reach of clients.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error($$select * from public.exam_attempt_registrations$$, '42501');
select t.expect_error(format('select public.fc_exams_decide_attempt_assignment(%L, %L, %L, %L, now(), now(), null)',
  t.id('open1'), '00000000-0000-4000-8000-0000000000e2', t.id('live'), 'mock'), '42501');
reset role;

-- 13. registered_at never changes once stored.
do $$ begin
  perform t.expect_error(format('update public.exam_attempts set registered_at = now() - interval ''1 day'' where id = %L', t.a('r1')), '23514');
  perform t.expect_error(format('update public.exam_attempts set registered_at = null where id = %L', t.a('r1')), '23514');
end $$;

rollback;
select 'attempt-verification: ok';
