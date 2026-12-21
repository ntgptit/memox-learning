-- Results of a class assignment for its teachers (WBS-EDU-BE-008; docs/product/features/edu-platform.md §6.3, E7, E12, E22, E23, AC-09),
-- run by scripts/test-db.sh with every migration applied.
--   ...d1 teacher T   ...d2 learner L (joined long ago)   ...d3 stranger S (never in the class)
--   ...d4 learner M (joins now)   ...d5 learner N (joined long ago, left 8 days ago)   ...d6 teacher U of another class
-- Attempts are stored by the test owner with the status exam_save_attempt would have decided (tested in
-- assignment-attempts.sql and attempt-verification.sql); the trigger still stamps received_at in insert order.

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
create function t.a(p text) returns uuid language sql immutable as $$ select md5('result:' || p)::uuid $$;
grant execute on function t.a(text) to public;
-- A submitted attempt of user p_user, with a result when p_score is given (out of 100).
create function t.attempt(p_name text, p_user uuid, p_assignment uuid, p_mode text, p_status text, p_note text, p_score integer)
returns void language plpgsql as $$
begin
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at,
    assignment_id, assignment_status, assignment_note)
  values (t.a(p_name), p_user, '00000000-0000-4000-8000-00000000d012', p_mode, case p_mode when 'practice' then 'listening' end,
    case when p_score is null then 'in_progress' else 'submitted' end, now() - interval '1 hour',
    case p_mode when 'mock' then now() end, case when p_score is not null then now() - interval '30 minutes' end,
    p_assignment, p_status, p_note);
  if p_score is not null then
    insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level,
      duration_ms, section_scores, detail)
    values (t.a(p_name), '00000000-0000-4000-8000-00000000d003', p_score, 100, 1, 1, 1, case p_mode when 'mock' then 2 end,
      1000, '[]', '[]');
  end if;
end;
$$;
-- The row of one learner in the results.
create function t.row(p_results jsonb, p_user uuid) returns jsonb language sql as $$
  select l from jsonb_array_elements(p_results -> 'learners') l where l ->> 'user_id' = p_user::text
$$;
grant execute on function t.row(jsonb, uuid) to public;

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000d1', 't@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d2', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d3', 's@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d5', 'n@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d6', 'u@example.test', '{}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000d1', 'teacher'), ('00000000-0000-4000-8000-0000000000d6', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000d1', 'Cô Thu'),
  ('00000000-0000-4000-8000-0000000000d2', 'Lan'),
  ('00000000-0000-4000-8000-0000000000d3', 'Sơn'),
  ('00000000-0000-4000-8000-0000000000d4', 'Minh'),
  ('00000000-0000-4000-8000-0000000000d5', 'Nam'),
  ('00000000-0000-4000-8000-0000000000d6', 'Thầy Uy');

insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000d001', 'topik-results', 'pbt', 'TOPIK results');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000d002', '00000000-0000-4000-8000-00000000d001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000d003', '00000000-0000-4000-8000-00000000d002');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-00000000d004', 'de-results', 'Đề kết quả', '00000000-0000-4000-8000-00000000d002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions,
  total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000d012', '00000000-0000-4000-8000-00000000d004', 1, '00000000-0000-4000-8000-00000000d002',
   '00000000-0000-4000-8000-00000000d003', '{"exam": {"code": "de-results", "title": "Đề kết quả"}, "groups": []}', '{}', '{}', 1, 100, 60, null, false);
insert into t.ids values
  ('live', '00000000-0000-4000-8000-00000000d012'),
  ('class', null), ('other_class', null), ('practice', null), ('mock', null), ('past', null);

-- 1. T's class: L and N joined 20 days ago, N left 8 days ago; M joins now. U has a class of their own.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp tối') ->> 'id')::uuid where name = 'class';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d6');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp của U') ->> 'id')::uuid where name = 'other_class';
end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('class');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d2');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000d5');
select public.fc_classes_join_class_by_code((select code from t.code));
select public.fc_classes_leave_class(t.id('class'));
select t.as_user('00000000-0000-4000-8000-0000000000d4');
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
update public.class_member_periods set joined_at = now() - interval '20 days' where class_id = t.id('class') and user_id = '00000000-0000-4000-8000-0000000000d2';
update public.class_member_periods set joined_at = now() - interval '20 days', left_at = now() - interval '8 days'
where class_id = t.id('class') and user_id = '00000000-0000-4000-8000-0000000000d5';

-- 2. Assignments: practice (highest, unlimited) and mock (first, two attempts), both created 10 days ago without a due date;
-- "past" created 10 days ago and due 5 days ago.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$ begin
  perform t.kind(t.id('live'), 'practice');
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'practice') ->> 'id')::uuid where name = 'practice';
  perform t.kind(t.id('live'), 'test');
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": 2}') ->> 'id')::uuid where name = 'mock';
  update t.ids set id = (public.fc_classes_create_class_assignment(t.id('class'), t.id('live'), 'mock', '{"max_attempts": null}') ->> 'id')::uuid where name = 'past';
end $$;
reset role;
update public.class_assignments set created_at = now() - interval '10 days' where id in (t.id('practice'), t.id('mock'));
update public.class_assignments set created_at = now() - interval '10 days', due_at = now() - interval '5 days' where id = t.id('past');

-- 3. Attempts.
--   practice, L: counted 40, 90, 60; pending 99; personal (rejected) 100 → highest counted is 90.
--   practice, N (left): counted 70.   practice, S: personal|not_assigned 100.   L without any assignment: 100.
--   mock, L: counted 50 then 80; personal|no_attempts_left 100.   past, L: counted 30, received after due_at.
--   past, M: personal|not_assigned (joined after due).
select t.attempt('p1', '00000000-0000-4000-8000-0000000000d2', t.id('practice'), 'practice', 'counted', null, 40);
select t.attempt('p2', '00000000-0000-4000-8000-0000000000d2', t.id('practice'), 'practice', 'counted', null, 90);
select t.attempt('p3', '00000000-0000-4000-8000-0000000000d2', t.id('practice'), 'practice', 'counted', null, 60);
select t.attempt('p4', '00000000-0000-4000-8000-0000000000d2', t.id('practice'), 'practice', 'pending_verification', 'revoked', 99);
select t.attempt('p5', '00000000-0000-4000-8000-0000000000d2', t.id('practice'), 'practice', 'personal', 'teacher_rejected', 100);
select t.attempt('n1', '00000000-0000-4000-8000-0000000000d5', t.id('practice'), 'practice', 'counted', null, 70);
select t.attempt('s1', '00000000-0000-4000-8000-0000000000d3', t.id('practice'), 'practice', 'personal', 'not_assigned', 100);
select t.attempt('x1', '00000000-0000-4000-8000-0000000000d2', null, 'practice', null, null, 100);
select t.attempt('m1', '00000000-0000-4000-8000-0000000000d2', t.id('mock'), 'mock', 'counted', null, 50);
select t.attempt('m2', '00000000-0000-4000-8000-0000000000d2', t.id('mock'), 'mock', 'counted', null, 80);
select t.attempt('m3', '00000000-0000-4000-8000-0000000000d2', t.id('mock'), 'mock', 'personal', 'no_attempts_left', 100);
select t.attempt('d1', '00000000-0000-4000-8000-0000000000d2', t.id('past'), 'mock', 'counted', null, 30);
select t.attempt('d2', '00000000-0000-4000-8000-0000000000d4', t.id('past'), 'mock', 'personal', 'not_assigned', 100);

-- 4. Practice, highest: L shows 90; N, who left, still shows (E12); M, joined while it had no due date, is not started;
-- the stranger S is not listed although an attempt carries the assignment (E22, E7).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare
  v jsonb := public.fc_classes_list_assignment_results(t.id('practice'));
  l jsonb := t.row(v, '00000000-0000-4000-8000-0000000000d2');
  n jsonb := t.row(v, '00000000-0000-4000-8000-0000000000d5');
  m jsonb := t.row(v, '00000000-0000-4000-8000-0000000000d4');
begin
  assert v -> 'assignment' ->> 'grading_policy' = 'highest', 'practice is highest';
  assert jsonb_array_length(v -> 'learners') = 3, format('L, M, N listed, got %s', v -> 'learners');
  assert t.row(v, '00000000-0000-4000-8000-0000000000d3') is null, 'stranger not listed';
  assert l ->> 'status' = 'done' and (l -> 'score' ->> 'total_score')::int = 90 and l -> 'score' ->> 'attempt_id' = t.a('p2')::text,
    format('L highest counted is 90, got %s', l);
  assert (l ->> 'counted_count')::int = 3 and (l ->> 'pending_count')::int = 1, format('L counts, got %s', l);
  assert jsonb_array_length(l -> 'attempts') = 4, 'counted and pending attempts listed, not the personal ones';
  assert not exists (select 1 from jsonb_array_elements(l -> 'attempts') a where a ->> 'id' in (t.a('p5')::text, t.a('x1')::text)),
    'no personal or unassigned attempt';
  assert (l -> 'attempts' -> 0 ->> 'id') = t.a('p1')::text, 'receive order';
  assert (l ->> 'in_class')::boolean, 'L is in the class';
  assert n ->> 'status' = 'done' and (n -> 'score' ->> 'total_score')::int = 70 and not (n ->> 'in_class')::boolean, format('N got %s', n);
  assert m ->> 'status' = 'not_started' and m -> 'score' = 'null'::jsonb and (m ->> 'counted_count')::int = 0, format('M got %s', m);
  assert (v -> 'learners' -> 0 ->> 'display_name') = 'Lan', 'by display name';
end $$;

-- 5. Mock, first: the first counted attempt (50), not the personal 100. AC-09: changing the policy changes the next read and
-- writes an audit row; setting the same policy again writes nothing.
do $$
declare v jsonb;
begin
  v := public.fc_classes_list_assignment_results(t.id('mock'));
  assert (t.row(v, '00000000-0000-4000-8000-0000000000d2') -> 'score' ->> 'total_score')::int = 50, format('mock first, got %s', v);
  assert v -> 'assignment' -> 'grading_policy_changed_at' = 'null'::jsonb, 'never changed';
  v := public.fc_classes_set_assignment_grading_policy(t.id('mock'), 'highest');
  assert v ->> 'grading_policy' = 'highest' and v ->> 'grading_policy_changed_at' is not null, format('changed, got %s', v);
  v := public.fc_classes_list_assignment_results(t.id('mock'));
  assert (t.row(v, '00000000-0000-4000-8000-0000000000d2') -> 'score' ->> 'total_score')::int = 80, 'highest after the change';
  perform public.fc_classes_set_assignment_grading_policy(t.id('mock'), 'latest');
  perform public.fc_classes_set_assignment_grading_policy(t.id('mock'), 'latest');
  v := public.fc_classes_list_assignment_results(t.id('mock'));
  assert (t.row(v, '00000000-0000-4000-8000-0000000000d2') -> 'score' ->> 'attempt_id') = t.a('m2')::text, 'latest is m2';
  perform public.fc_classes_set_assignment_grading_policy(t.id('practice'), 'first');
  v := public.fc_classes_list_assignment_results(t.id('practice'));
  assert (t.row(v, '00000000-0000-4000-8000-0000000000d2') -> 'score' ->> 'total_score')::int = 40, 'practice first is 40';
  perform t.expect_error(format('select public.fc_classes_set_assignment_grading_policy(%L, %L)', t.id('mock'), 'average'), '23514');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.admin_audit_logs where action = 'assignment.grading_policy_changed' and target_id = t.id('mock')::text) = 2,
    'two changes of mock audited';
  assert (select before ->> 'grading_policy' || '>' || (after ->> 'grading_policy') || '|' || actor_id from public.admin_audit_logs
    where action = 'assignment.grading_policy_changed' and target_id = t.id('mock')::text order by id limit 1)
    = 'first>highest|00000000-0000-4000-8000-0000000000d1', 'audit content';
end $$;
set local role authenticated;

-- 6. "past": L and N were in the class when it was assigned; M joined after it was due and is not listed even with an attempt
-- carrying it. L's attempt was received after the due date: late.
do $$
declare v jsonb := public.fc_classes_list_assignment_results(t.id('past'));
begin
  assert jsonb_array_length(v -> 'learners') = 2, format('L and N, got %s', v -> 'learners');
  assert t.row(v, '00000000-0000-4000-8000-0000000000d4') is null, 'joined after due: not listed';
  assert t.row(v, '00000000-0000-4000-8000-0000000000d5') ->> 'status' = 'not_started', 'N granted, not started';
  assert (t.row(v, '00000000-0000-4000-8000-0000000000d2') -> 'score' ->> 'late')::boolean, 'late';
end $$;

-- 7. An attempt for its results screen; only counted or pending ones of the teacher's own class.
do $$
declare v jsonb := public.fc_classes_get_assignment_attempt(t.a('p2'));
begin
  assert v ->> 'user_id' = '00000000-0000-4000-8000-0000000000d2' and v ->> 'display_name' = 'Lan', format('got %s', v);
  assert (v -> 'result' ->> 'total_score')::int = 90 and v ->> 'assignment_status' = 'counted', 'result';
  assert v -> 'device' ->> 'started_at' is not null, 'device times are marked as such';
  assert public.fc_classes_get_assignment_attempt(t.a('p4')) ->> 'assignment_status' = 'pending_verification', 'pending one visible';
  assert public.fc_exams_check_view_attempt(t.a('p2')) and not public.fc_exams_check_view_attempt(t.a('s1')), 'can_view_attempt';
end $$;
select t.expect_error(format('select public.fc_classes_get_assignment_attempt(%L)', t.a('s1')), '42501');
select t.expect_error(format('select public.fc_classes_get_assignment_attempt(%L)', t.a('p5')), '42501');
select t.expect_error(format('select public.fc_classes_get_assignment_attempt(%L)', t.a('x1')), '42501');
select t.expect_error(format('select public.fc_classes_get_assignment_attempt(%L)', gen_random_uuid()), '42501');

-- 8. The teacher of another class and the learner get 42501 everywhere.
select t.as_user('00000000-0000-4000-8000-0000000000d6');
select t.expect_error(format('select public.fc_classes_list_assignment_results(%L)', t.id('practice')), '42501');
select t.expect_error(format('select public.fc_classes_get_assignment_attempt(%L)', t.a('p2')), '42501');
select t.expect_error(format('select public.fc_classes_set_assignment_grading_policy(%L, %L)', t.id('practice'), 'latest'), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000d2');
select t.expect_error(format('select public.fc_classes_list_assignment_results(%L)', t.id('practice')), '42501');
select t.expect_error(format('select public.fc_classes_get_assignment_attempt(%L)', t.a('p2')), '42501');
select t.expect_error(format('select public.fc_classes_set_assignment_grading_policy(%L, %L)', t.id('practice'), 'latest'), '42501');
select t.expect_error(format('select public.fc_classes_list_assignment_results(%L)', gen_random_uuid()), '42501');
select t.expect_error(format('select public.fc_exams_get_attempt_teacher_payload(null::public.exam_attempts, null::public.exam_results, now())'), '42501');
select set_config('request.jwt.claim.sub', '', true);
select t.expect_error(format('select public.fc_classes_list_assignment_results(%L)', t.id('practice')), '42501');

-- 9. Archived class: results stay readable; the policy cannot change.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select public.fc_classes_set_class_archived(t.id('class'), true);
do $$ begin
  assert jsonb_array_length(public.fc_classes_list_assignment_results(t.id('practice')) -> 'learners') = 3, 'readable when archived';
  perform t.expect_error(format('select public.fc_classes_set_assignment_grading_policy(%L, %L)', t.id('practice'), 'latest'), '23514');
end $$;
reset role;

rollback;
select 'assignment-results: ok';
