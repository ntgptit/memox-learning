-- Assignments to some learners (WBS-EDU-BE-028; docs/product/features/edu-platform.md §5.5, §6.3, §6.4, E22, AC-04, AC-41), run by
-- scripts/test-db.sh with every migration applied.
--   ...d1 teacher A   ...d2 teacher B   ...d3 learner L   ...d4 learner M   ...d5 learner N (not a target)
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
-- The ids of the assignments the caller sees in list_my_assignments.
create function t.my_ids() returns uuid[] language sql as $$
  select coalesce(array_agg((x ->> 'id')::uuid), '{}') from jsonb_array_elements(public.fc_classes_list_my_assignments()) x
$$;
grant execute on function t.my_ids() to public;

insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000000d1', 'a@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d2', 'b@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d3', 'l@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d4', 'm@example.test', '{}'),
  ('00000000-0000-4000-8000-0000000000d5', 'n@example.test', '{}');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000d1', 'teacher'),
  ('00000000-0000-4000-8000-0000000000d2', 'teacher');
insert into public.user_profiles (user_id, display_name) values
  ('00000000-0000-4000-8000-0000000000d1', 'Cô An'),
  ('00000000-0000-4000-8000-0000000000d2', 'Thầy Bình'),
  ('00000000-0000-4000-8000-0000000000d3', 'Lan'),
  ('00000000-0000-4000-8000-0000000000d4', 'Minh'),
  ('00000000-0000-4000-8000-0000000000d5', 'Nam');

-- A system exam: version 1 no longer in force, version 2 live, version 3 an editor's trial (closed from the start).
insert into public.exam_formats (id, code, delivery, name) values ('00000000-0000-4000-8000-00000000e001', 'topik-test', 'pbt', 'TOPIK test');
insert into public.exam_blueprints (id, format_id, version, status) values ('00000000-0000-4000-8000-00000000e002', '00000000-0000-4000-8000-00000000e001', 1, 'active');
insert into public.exam_scoring_scales (id, blueprint_id) values ('00000000-0000-4000-8000-00000000e003', '00000000-0000-4000-8000-00000000e002');
insert into public.exams (id, code, title, blueprint_id, status) values
  ('00000000-0000-4000-8000-00000000e004', 'de-1', 'Đề 1', '00000000-0000-4000-8000-00000000e002', 'published');
insert into public.exam_versions (id, exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions,
  total_score, total_seconds, unpublished_at, trial) values
  ('00000000-0000-4000-8000-00000000e011', '00000000-0000-4000-8000-00000000e004', 1, '00000000-0000-4000-8000-00000000e002',
   '00000000-0000-4000-8000-00000000e003', '{"exam": {"code": "de-1", "title": "Đề 1 (cũ)"}, "groups": []}', '{}', '{}', 1, 1, 60, now(), false),
  ('00000000-0000-4000-8000-00000000e012', '00000000-0000-4000-8000-00000000e004', 2, '00000000-0000-4000-8000-00000000e002',
   '00000000-0000-4000-8000-00000000e003', '{"exam": {"code": "de-1", "title": "Đề 1"}, "groups": []}', '{}', '{}', 1, 1, 60, null, false),
  ('00000000-0000-4000-8000-00000000e013', '00000000-0000-4000-8000-00000000e004', 3, '00000000-0000-4000-8000-00000000e002',
   '00000000-0000-4000-8000-00000000e003', '{"exam": {"code": "de-1", "title": "Đề 1 (thử)"}, "groups": []}', '{}', '{}', 1, 1, 60, now(), true);
insert into t.ids values ('live', '00000000-0000-4000-8000-00000000e012'), ('c', null), ('other', null), ('x', null), ('wc', null);

set local role authenticated;

-- 1. Teacher A's class with learners L, M and N.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp chiều') ->> 'id')::uuid where name = 'c';
end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('c');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000d4');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000d5');
select public.fc_classes_join_class_by_code((select code from t.code));
reset role;
update public.class_member_periods set joined_at = now() - interval '10 days' where class_id = t.id('c');
set local role authenticated;

-- 2. Creating: targets are required and must be learners of the class; two learners get it, the third does not see it.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
-- The practice assignment of this test dates from before the split (TPK-KIND-05): the exam is practice while it is made.
select t.kind(t.id('live'), 'practice');
select t.expect_error($q$select public.fc_classes_create_class_assignment(t.id('c'), t.id('live'), 'practice', '{"scope": "targets"}')$q$, '23514');
select t.expect_error($q$select public.fc_classes_create_class_assignment(t.id('c'), t.id('live'), 'practice', '{"scope": "targets", "targets": []}')$q$, '23514');
select t.expect_error($q$select public.fc_classes_create_class_assignment(t.id('c'), t.id('live'), 'practice', '{"scope": "some"}')$q$, '23514');
select t.expect_error($q$select public.fc_classes_create_class_assignment(t.id('c'), t.id('live'), 'practice',
  '{"scope": "targets", "targets": ["00000000-0000-4000-8000-0000000000d2"]}')$q$, '23514');
do $$
declare v jsonb := public.fc_classes_create_class_assignment(t.id('c'), t.id('live'), 'practice',
  '{"scope": "targets", "targets": ["00000000-0000-4000-8000-0000000000d3", "00000000-0000-4000-8000-0000000000d4", "00000000-0000-4000-8000-0000000000d4"]}');
begin
  if v ->> 'scope' <> 'targets' or jsonb_array_length(v -> 'target_user_ids') <> 2 then raise exception 'targets payload: %', v; end if;
  update t.ids set id = (v ->> 'id')::uuid where name = 'x';
  perform t.kind(t.id('live'), 'test');
  v := public.fc_classes_create_class_assignment(t.id('c'), t.id('live'), 'mock');
  if v -> 'target_user_ids' <> '[]'::jsonb or v ->> 'scope' <> 'class' then raise exception 'whole class payload: %', v; end if;
  update t.ids set id = (v ->> 'id')::uuid where name = 'wc';
end $$;
-- Teacher B (not of the class) cannot change the targets; a whole-class assignment has none.
select t.as_user('00000000-0000-4000-8000-0000000000d2');
select t.expect_error($q$select public.fc_classes_set_class_assignment_targets(t.id('x'), array['00000000-0000-4000-8000-0000000000d3'::uuid])$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select t.expect_error($q$select public.fc_classes_set_class_assignment_targets(t.id('wc'), array['00000000-0000-4000-8000-0000000000d3'::uuid])$q$, '23514');
select t.expect_error($q$select public.fc_classes_set_class_assignment_targets(t.id('x'), '{}')$q$, '23514');

select t.as_user('00000000-0000-4000-8000-0000000000d3');
do $$ begin
  if not (t.id('x') = any (t.my_ids())) or not (t.id('wc') = any (t.my_ids())) then raise exception 'L should see both'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d5');
do $$ begin
  if t.id('x') = any (t.my_ids()) then raise exception 'N is not a target and must not see it'; end if;
  if not (t.id('wc') = any (t.my_ids())) then raise exception 'N sees the whole-class one'; end if;
end $$;
select t.expect_error($q$select public.fc_classes_register_assignment_attempt(gen_random_uuid(), t.id('x'))$q$, 'P0002');
reset role;
do $$ begin
  if not public.fc_classes_check_assignment_assigned_now(t.id('x'), '00000000-0000-4000-8000-0000000000d3') then raise exception 'L assigned now'; end if;
  if public.fc_classes_check_assignment_assigned_now(t.id('x'), '00000000-0000-4000-8000-0000000000d5') then raise exception 'N not assigned'; end if;
end $$;

-- 3. AC-41: M is taken out, then put back. Two target periods are kept; while out M does not see it and an attempt
--    registered online then is personal; an offline attempt is not counted by itself.
update public.class_assignment_targets set added_at = now() - interval '9 days' where assignment_id = t.id('x');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare v jsonb := public.fc_classes_set_class_assignment_targets(t.id('x'), array['00000000-0000-4000-8000-0000000000d3'::uuid]);
begin
  if jsonb_array_length(v -> 'target_user_ids') <> 1 then raise exception 'M still a target: %', v; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d4');
do $$
declare v jsonb;
begin
  if t.id('x') = any (t.my_ids()) then raise exception 'M sees it while out of the targets'; end if;
  v := public.fc_classes_register_assignment_attempt('00000000-0000-4000-8000-0000000000f1', t.id('x'));
  if v ->> 'note' is distinct from 'removed_from_targets' then raise exception 'registration while out: %', v; end if;
end $$;
reset role;
do $$
declare d record;
begin
  select * into d from public.fc_exams_decide_attempt_assignment(t.id('x'), '00000000-0000-4000-8000-0000000000d4', t.id('live'), 'practice', now(),
    now(), 'removed_from_targets');
  if d.status <> 'personal' or d.note <> 'removed_from_targets' then raise exception 'registered while out: % %', d.status, d.note; end if;
  select * into d from public.fc_exams_decide_attempt_assignment(t.id('x'), '00000000-0000-4000-8000-0000000000d4', t.id('live'), 'practice', now(), null, null);
  if d.status <> 'pending_verification' or d.note <> 'removed_from_targets' then raise exception 'offline while out: % %', d.status, d.note; end if;
end $$;
update public.class_assignment_targets set removed_at = now() - interval '5 days'
where assignment_id = t.id('x') and user_id = '00000000-0000-4000-8000-0000000000d4';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select public.fc_classes_set_class_assignment_targets(t.id('x'), array['00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000d4']::uuid[]);
select t.as_user('00000000-0000-4000-8000-0000000000d4');
do $$
declare v jsonb;
begin
  if not (t.id('x') = any (t.my_ids())) then raise exception 'M sees it again'; end if;
  v := public.fc_classes_register_assignment_attempt('00000000-0000-4000-8000-0000000000f2', t.id('x'));
  if v ->> 'note' is not null then raise exception 'registration after coming back: %', v; end if;
end $$;
reset role;
do $$
declare d record;
begin
  if (select count(*) from public.class_assignment_targets where assignment_id = t.id('x') and user_id = '00000000-0000-4000-8000-0000000000d4') <> 2 then
    raise exception 'two target periods expected';
  end if;
  -- Registered online inside the new period: counted.
  select * into d from public.fc_exams_decide_attempt_assignment(t.id('x'), '00000000-0000-4000-8000-0000000000d4', t.id('live'), 'practice', now(), now(), null);
  if d.status <> 'counted' then raise exception 'registered after coming back: % %', d.status, d.note; end if;
  -- Offline, after a gap: it may have started while out, so a teacher decides.
  select * into d from public.fc_exams_decide_attempt_assignment(t.id('x'), '00000000-0000-4000-8000-0000000000d4', t.id('live'), 'practice', now(), null, null);
  if d.status <> 'pending_verification' or d.note <> 'targets_changed' then raise exception 'offline after a gap: % %', d.status, d.note; end if;
  -- L never left the targets: an offline attempt counts.
  select * into d from public.fc_exams_decide_attempt_assignment(t.id('x'), '00000000-0000-4000-8000-0000000000d3', t.id('live'), 'practice', now(), null, null);
  if d.status <> 'counted' then raise exception 'L offline: % %', d.status, d.note; end if;
  -- N was never a target.
  select * into d from public.fc_exams_decide_attempt_assignment(t.id('x'), '00000000-0000-4000-8000-0000000000d5', t.id('live'), 'practice', now(), null, null);
  if d.status <> 'personal' or d.note <> 'not_assigned' then raise exception 'N: % %', d.status, d.note; end if;
end $$;

-- 4. E22: a learner who joins later does not get an assignment to some learners; the progress counts only the targets.
insert into auth.users (id, email, raw_app_meta_data) values ('00000000-0000-4000-8000-0000000000d6', 'o@example.test', '{}');
insert into public.user_profiles (user_id, display_name) values ('00000000-0000-4000-8000-0000000000d6', 'Oanh');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d6');
select public.fc_classes_join_class_by_code((select code from t.code));
do $$ begin
  if t.id('x') = any (t.my_ids()) then raise exception 'a late joiner got an assignment to some learners'; end if;
end $$;

-- 5. A learner who is not in the class now cannot be put in the targets; a revoked assignment cannot change.
select t.as_user('00000000-0000-4000-8000-0000000000d5');
select public.fc_classes_leave_class(t.id('c'));
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select t.expect_error($q$select public.fc_classes_set_class_assignment_targets(t.id('x'), array['00000000-0000-4000-8000-0000000000d5'::uuid])$q$, '23514');
select public.fc_classes_revoke_class_assignment(t.id('x'));
select t.expect_error($q$select public.fc_classes_set_class_assignment_targets(t.id('x'), array['00000000-0000-4000-8000-0000000000d3'::uuid])$q$, '23514');
-- The internal helpers are not callable.
select t.expect_error($q$select public.fc_classes_check_assignment_target_open(null::public.class_assignments, null)$q$, '42501');
reset role;

rollback;
select 'assignment-targets: ok';
