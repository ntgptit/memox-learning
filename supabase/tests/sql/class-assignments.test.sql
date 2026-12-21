-- Class assignments of a system exam version and who is assigned them (WBS-EDU-BE-005, BE-009; docs/product/features/edu-platform.md §5.5,
-- §6.2, §6.3, E12, E22, E23, E25, AC-04, AC-31, AC-34), run by scripts/test-db.sh with every migration applied.
--   ...d1 teacher A   ...d2 teacher B   ...d3 learner L (joined long ago)   ...d4 learner M (joins now)
--   ...d5 learner N (joined long ago, left, joins again now)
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
insert into t.ids values
  ('old', '00000000-0000-4000-8000-00000000e011'),
  ('live', '00000000-0000-4000-8000-00000000e012'),
  ('trial', '00000000-0000-4000-8000-00000000e013'),
  ('a1', null), ('a2', null), ('open', null), ('mock', null), ('past', null);

set local role authenticated;

-- 1. Teacher A has a class with learner L in it, and an archived class.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$ begin
  update t.ids set id = (public.fc_classes_create_class('Lớp sáng') ->> 'id')::uuid where name = 'a1';
  update t.ids set id = (public.fc_classes_create_class('Lớp cũ') ->> 'id')::uuid where name = 'a2';
  perform public.fc_classes_set_class_archived(t.id('a2'), true);
end $$;
reset role;
create table t.code as select join_code as code from public.classes where id = t.id('a1');
grant select on t.code to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select public.fc_classes_join_class_by_code((select code from t.code));
select t.as_user('00000000-0000-4000-8000-0000000000d5');
select public.fc_classes_join_class_by_code((select code from t.code));
select public.fc_classes_leave_class(t.id('a1'));
reset role;
-- L joined 20 days ago; N's first period ran from 20 days ago to 8 days ago.
update public.class_member_periods set joined_at = now() - interval '20 days' where class_id = t.id('a1') and user_id = '00000000-0000-4000-8000-0000000000d3';
update public.class_members set joined_at = now() - interval '20 days' where class_id = t.id('a1') and user_id = '00000000-0000-4000-8000-0000000000d3';
update public.class_member_periods set joined_at = now() - interval '20 days', left_at = now() - interval '8 days'
where class_id = t.id('a1') and user_id = '00000000-0000-4000-8000-0000000000d5';
set local role authenticated;

-- 2. public.fc_classes_check_assign_exam (§6.2): the live system version only, by a teacher of the class, in a class that is not archived.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$ begin
  if not public.fc_classes_check_assign_exam(t.id('live'), t.id('a1')) then raise exception 'live version not assignable'; end if;
  if public.fc_classes_check_assign_exam(t.id('trial'), t.id('a1')) then raise exception 'trial version assignable'; end if;
  if public.fc_classes_check_assign_exam(t.id('old'), t.id('a1')) then raise exception 'unpublished version assignable'; end if;
  if public.fc_classes_check_assign_exam(t.id('live'), t.id('a2')) then raise exception 'archived class assignable'; end if;
end $$;

-- 3. Creating: defaults by mode (E23), settings override them, the version is pinned. The exam's kind is switched before each
-- assignment so that both modes can be made on one exam, as before the split (TPK-KIND-05).
select t.kind(t.id('live'), 'practice');
do $$
declare v jsonb := public.fc_classes_create_class_assignment(t.id('a1'), t.id('live'), 'practice');
begin
  if v ->> 'max_attempts' is not null or v ->> 'grading_policy' <> 'highest' or v ->> 'scope' <> 'class' or v ->> 'status' <> 'open'
     or (v ->> 'version_id')::uuid <> t.id('live') or v ->> 'exam_title' <> 'Đề 1' or (v ->> 'version')::int <> 2 then
    raise exception 'practice defaults wrong: %', v;
  end if;
  update t.ids set id = (v ->> 'id')::uuid where name = 'open';

  perform t.kind(t.id('live'), 'test');
  v := public.fc_classes_create_class_assignment(t.id('a1'), t.id('live'), 'mock', jsonb_build_object('due_at', now() + interval '7 days'));
  if (v ->> 'max_attempts')::int <> 1 or v ->> 'grading_policy' <> 'first' then raise exception 'mock defaults wrong: %', v; end if;
  update t.ids set id = (v ->> 'id')::uuid where name = 'mock';

  perform t.kind(t.id('live'), 'practice');
  v := public.fc_classes_create_class_assignment(t.id('a1'), t.id('live'), 'practice',
    jsonb_build_object('due_at', now() + interval '1 day', 'max_attempts', 3, 'grading_policy', 'latest'));
  if (v ->> 'max_attempts')::int <> 3 or v ->> 'grading_policy' <> 'latest' then raise exception 'settings ignored: %', v; end if;
  update t.ids set id = (v ->> 'id')::uuid where name = 'past';

  perform t.kind(t.id('live'), 'test');
  v := public.fc_classes_create_class_assignment(t.id('a1'), t.id('live'), 'mock', '{"max_attempts": null}');
  if v ->> 'max_attempts' is not null or v ->> 'grading_policy' <> 'first' then raise exception 'explicit unlimited ignored: %', v; end if;
  perform public.fc_classes_revoke_class_assignment((v ->> 'id')::uuid);

  perform t.kind(t.id('live'), 'practice');
  v := public.fc_classes_create_class_assignment(t.id('a1'), t.id('live'), 'practice', jsonb_build_object('opens_at', now() + interval '1 day'));
  if v ->> 'status' <> 'scheduled' then raise exception 'future opening not scheduled: %', v; end if;
  perform public.fc_classes_revoke_class_assignment((v ->> 'id')::uuid);
  perform t.kind(t.id('live'), 'test');
end $$;
-- TPK-KIND-04: from now on an assignment's mode is the exam's kind.
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('live'), 'practice'), '23514');
select t.kind(t.id('live'), 'practice');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('live'), 'mock'), '23514');
select t.kind(t.id('live'), 'test');
reset role;
-- "past" was created 10 days ago and was due 5 days ago.
update public.class_assignments set created_at = now() - interval '10 days', due_at = now() - interval '5 days' where id = t.id('past');
set local role authenticated;

-- 4. Refusals (AC-31): trial, no longer in force, unknown version, bad settings, archived class, another teacher, a learner.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('trial'), 'practice'), '23514');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('old'), 'mock'), '23514');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), gen_random_uuid(), 'mock'), 'P0002');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('live'), 'exam'), '23514');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L, %L)', t.id('a1'), t.id('live'), 'mock', '{"max_attempts": 0}'), '23514');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L, %L)', t.id('a1'), t.id('live'), 'mock', '{"grading_policy": "best"}'), '23514');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L, %L)', t.id('a1'), t.id('live'), 'mock',
  jsonb_build_object('due_at', now() - interval '1 hour')), '23514');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L, %L)', t.id('a1'), t.id('live'), 'mock',
  jsonb_build_object('opens_at', now() + interval '2 days', 'due_at', now() + interval '1 day')), '23514');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a2'), t.id('live'), 'practice'), '23514');
select t.as_user('00000000-0000-4000-8000-0000000000d2');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('live'), 'practice'), '42501');
select t.expect_error(format('select public.fc_classes_list_class_assignments(%L)', t.id('a1')), '42501');
select t.expect_error(format('select public.fc_classes_revoke_class_assignment(%L)', t.id('open')), '42501');
do $$ begin
  if public.fc_classes_check_assign_exam(t.id('live'), t.id('a1')) then raise exception 'teacher B may assign in the class of A'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('live'), 'practice'), '42501');
select t.expect_error(format('select public.fc_classes_list_class_assignments(%L)', t.id('a1')), '42501');
select t.expect_error(format('select public.fc_classes_revoke_class_assignment(%L)', t.id('open')), '42501');

-- 5. The teacher lists the class: three live assignments first, then the two revoked ones.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare v jsonb := public.fc_classes_list_class_assignments(t.id('a1'));
begin
  if jsonb_array_length(v) <> 5 or (select count(*) from jsonb_array_elements(v) x where x ->> 'status' = 'revoked') <> 2
     or v -> 0 ->> 'status' = 'revoked' then
    raise exception 'class list wrong: %', v;
  end if;
  if (select x ->> 'status' from jsonb_array_elements(v) x where (x ->> 'id')::uuid = t.id('past')) <> 'overdue' then
    raise exception 'past assignment not overdue: %', v;
  end if;
  if jsonb_array_length(public.fc_classes_list_class_assignments(t.id('a2'))) <> 0 then raise exception 'archived class not readable'; end if;
end $$;

-- 6. L (joined before all of them) is assigned all three, with what the download flow needs.
select t.as_user('00000000-0000-4000-8000-0000000000d3');
do $$
declare v jsonb := public.fc_classes_list_my_assignments();
begin
  if not (t.my_ids() @> array[t.id('open'), t.id('mock'), t.id('past')] and cardinality(t.my_ids()) = 3) then
    raise exception 'L assignments wrong: %', v;
  end if;
  if v -> 0 ->> 'class_name' <> 'Lớp sáng' or v -> 0 ->> 'exam_title' <> 'Đề 1' or (v -> 0 ->> 'version_id')::uuid <> t.id('live')
     or not (v -> 0 ? 'max_attempts') or v::text like '%@example.test%' then
    raise exception 'L assignment payload wrong: %', v;
  end if;
end $$;

-- 7. M joins now, after "past" was due (AC-04, E22): the open one and the one still due later, not the overdue one.
select t.as_user('00000000-0000-4000-8000-0000000000d4');
select public.fc_classes_join_class_by_code((select code from t.code));
do $$ begin
  if not (t.my_ids() @> array[t.id('open'), t.id('mock')] and cardinality(t.my_ids()) = 2) then
    raise exception 'M assignments wrong: %', public.fc_classes_list_my_assignments();
  end if;
end $$;

-- 8. N left 8 days ago and joins again now, after the due date (AC-34): the old period granted "past", the new one does not.
select t.as_user('00000000-0000-4000-8000-0000000000d5');
do $$ begin
  if cardinality(t.my_ids()) <> 0 then raise exception 'N sees assignments while out of the class'; end if;
end $$;
select public.fc_classes_join_class_by_code((select code from t.code));
do $$ begin
  if not (t.my_ids() @> array[t.id('open'), t.id('mock')] and cardinality(t.my_ids()) = 2) then
    raise exception 'N assignments after rejoining wrong: %', public.fc_classes_list_my_assignments();
  end if;
end $$;
reset role;
do $$ begin
  if not exists (
    select 1 from public.class_member_periods p, public.class_assignments a
    where p.user_id = '00000000-0000-4000-8000-0000000000d5' and p.left_at is not null and a.id = t.id('past')
      and public.fc_classes_get_assignment_period_grants(a, p)
  ) then raise exception 'the old period of N did not grant past'; end if;
  if public.fc_classes_check_assignment_assigned_now(t.id('past'), '00000000-0000-4000-8000-0000000000d5') then raise exception 'N is assigned past now'; end if;
  if not public.fc_classes_check_assignment_assigned_now(t.id('past'), '00000000-0000-4000-8000-0000000000d3') then raise exception 'L is not assigned past now'; end if;
  -- A teacher's own period never grants anything.
  if public.fc_classes_check_assignment_assigned_now(t.id('open'), '00000000-0000-4000-8000-0000000000d1') then raise exception 'teacher assigned as a student'; end if;
end $$;
set local role authenticated;

-- 9. L leaves: nothing is assigned to L any more; the teacher still sees every assignment (E12).
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select public.fc_classes_leave_class(t.id('a1'));
do $$ begin
  if cardinality(t.my_ids()) <> 0 then raise exception 'L still assigned after leaving: %', public.fc_classes_list_my_assignments(); end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$ begin
  if jsonb_array_length(public.fc_classes_list_class_assignments(t.id('a1'))) <> 5 then raise exception 'assignments lost when a learner left'; end if;
end $$;

-- 10. Revoking hides it from learners and keeps it (with its time) for the teacher; a second revoke changes nothing.
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare v jsonb := public.fc_classes_revoke_class_assignment(t.id('open'));
begin
  if v ->> 'status' <> 'revoked' or v ->> 'revoked_at' is null then raise exception 'not revoked: %', v; end if;
  if public.fc_classes_revoke_class_assignment(t.id('open')) ->> 'revoked_at' <> v ->> 'revoked_at' then raise exception 'second revoke moved the time'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d4');
do $$ begin
  if not (t.my_ids() = array[t.id('mock')]) then raise exception 'revoked assignment still listed for M: %', public.fc_classes_list_my_assignments(); end if;
end $$;
reset role;
do $$ begin
  if public.fc_classes_check_assignment_assigned_now(t.id('open'), '00000000-0000-4000-8000-0000000000d4') then raise exception 'M assigned a revoked one'; end if;
  if not exists (select 1 from public.class_assignments where id = t.id('open')) then raise exception 'revoking deleted the row'; end if;
end $$;

-- 11. The version stops being in force after it was assigned: the assignment keeps running (E25, AC-31).
update public.exam_versions set unpublished_at = now() where id = t.id('live');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d4');
do $$ begin
  if not (t.my_ids() = array[t.id('mock')]) then raise exception 'assignment lost when its version was unpublished'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select t.expect_error(format('select public.fc_classes_create_class_assignment(%L, %L, %L)', t.id('a1'), t.id('live'), 'practice'), '23514');

-- 12. An archived class is read-only: no revoke; learners see its assignments as closed.
select public.fc_classes_set_class_archived(t.id('a1'), true);
select t.expect_error(format('select public.fc_classes_revoke_class_assignment(%L)', t.id('mock')), '23514');
do $$ begin
  if jsonb_array_length(public.fc_classes_list_class_assignments(t.id('a1'))) <> 5 then raise exception 'archived class list wrong'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d4');
do $$ begin
  if public.fc_classes_list_my_assignments() -> 0 ->> 'status' <> 'closed' then raise exception 'archived class assignment not closed: %', public.fc_classes_list_my_assignments(); end if;
end $$;

-- 13. Signed-out callers get nothing; the table and the internal helpers are not reachable directly.
select set_config('request.jwt.claim.sub', '', true);
select t.expect_error(format('select public.fc_classes_list_class_assignments(%L)', t.id('a1')), '42501');
do $$ begin
  if jsonb_array_length(public.fc_classes_list_my_assignments()) <> 0 then raise exception 'signed-out caller sees assignments'; end if;
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select t.expect_error($$select * from public.class_assignments$$, '42501');
select t.expect_error(format('select public.fc_classes_check_assignment_assigned_now(%L, %L)', t.id('mock'), '00000000-0000-4000-8000-0000000000d4'), '42501');

reset role;
rollback;
select 'class-assignments: ok';
