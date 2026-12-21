-- One kind per exam (TPK-KIND-01..03): chosen at creation, changeable until the first publish, carried in the snapshot and the admin list,
-- run by scripts/test-db.sh. How each attempt path refuses the wrong mode is tested with the path (exam-attempts, exam-trials,
-- exam-offline-sync, class-assignments).
--   ...b1 admin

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
\ir exam-fixture.psql

create table t.kept (blueprint uuid, format uuid, a_test uuid, a_practice uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000b1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000b1', 'admin');
update t.kept set
  blueprint = t.test_frame('[{"skill":"reading","question_count":1,"duration_seconds":600,"max_score":2}]', '[{"level":0,"min_total":0}]');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);

-- 1. The kind is chosen at creation; left out it is a test, and an unknown kind is refused.
select t.expect_error(format('select public.fc_exams_create_exam(%L, %L, %L, null, false, %L)', 'X', 'x', (select blueprint from t.kept), 'both'), '23514');
do $$ begin
  update t.kept set
    a_test = public.fc_exams_create_exam('Đề thi', 'de-thi', blueprint, null, false),
    a_practice = public.fc_exams_create_exam('Đề luyện', 'de-luyen', blueprint, null, false, 'practice');
end $$;
reset role;
do $$ begin
  assert (select kind from public.exams where id = (select a_test from t.kept)) = 'test', 'a test by default';
  assert (select kind from public.exams where id = (select a_practice from t.kept)) = 'practice', 'the chosen kind is kept';
end $$;

-- 2. Before the first publish the kind can change; null keeps it; an unknown kind is refused.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
select public.fc_exams_update_exam((select a_test from t.kept), 'Đề thi', 'de-thi', null, null, 'practice');
select public.fc_exams_update_exam((select a_test from t.kept), 'Đề thi', 'de-thi', null, null);
select t.expect_error(format('select public.fc_exams_update_exam(%L, %L, %L, null, null, %L)', (select a_test from t.kept), 'Đề thi', 'de-thi', 'both'), '23514');
reset role;
do $$ begin
  assert (select kind from public.exams where id = (select a_test from t.kept)) = 'practice', 'changed before publishing, kept by null';
end $$;

-- 3. The authoring read says the kind and that it can still change.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
do $$ begin
  assert public.fc_exams_get_authoring((select a_test from t.kept)) -> 'exam' ->> 'kind' = 'practice', 'authoring kind';
  assert (public.fc_exams_get_authoring((select a_test from t.kept)) -> 'exam' ->> 'kind_locked')::boolean is false, 'not locked before publishing';
end $$;
reset role;

-- The snapshot carries the kind.
do $$ begin
  assert public.fc_exams_build_snapshot_base((select a_test from t.kept)) #>> '{snapshot,exam,kind}' = 'practice', 'snapshot has the kind';
end $$;

-- 4. Once a version has been published the kind is locked, even after unpublishing; the same kind and null still pass.
insert into public.exam_versions (exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds)
select k.a_test, 1, k.blueprint, (select id from public.exam_scoring_scales where blueprint_id = k.blueprint), '{}', '{}', '{}', 1, 2, 600 from t.kept k;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
select t.expect_error(format('select public.fc_exams_update_exam(%L, %L, %L, null, null, %L)', (select a_test from t.kept), 'Đề thi', 'de-thi', 'test'), '23514');
select public.fc_exams_update_exam((select a_test from t.kept), 'Đề thi mới', 'de-thi', null, null, 'practice');
select public.fc_exams_update_exam((select a_test from t.kept), 'Đề thi mới', 'de-thi', null, null);
do $$ begin
  assert (public.fc_exams_get_authoring((select a_test from t.kept)) -> 'exam' ->> 'kind_locked')::boolean, 'locked once published';
end $$;

-- 5. The admin list returns the kind and filters by it; an unknown kind is refused.
do $$ begin
  assert (select count(*) from public.fc_exams_list_exams_page(p_kind => 'practice')) = 2, 'two practice exams';
  assert (select count(*) from public.fc_exams_list_exams_page(p_kind => 'test')) = 0, 'no test exam left';
  assert (select kind from public.fc_exams_list_exams_page() where id = (select a_practice from t.kept)) = 'practice', 'the row has its kind';
end $$;
select t.expect_error($q$select * from public.fc_exams_list_exams_page(p_kind => 'both')$q$, '22023');

-- 6. The learner list gives each open exam its kind from the version; a version without one (published before the split) is a test.
reset role;
update t.kept set format = (select format_id from public.exam_blueprints where id = blueprint);
insert into public.exam_versions (exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds)
select k.a_practice, 1, k.blueprint, (select id from public.exam_scoring_scales where blueprint_id = k.blueprint), '{"exam":{"kind":"practice"}}', '{}', '{}', 1, 2, 600 from t.kept k;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
do $$
declare v_format uuid := (select format from t.kept);
begin
  assert (select kind from public.fc_exams_list_published_exams(v_format) where exam_id = (select a_test from t.kept)) = 'test', 'no kind in the snapshot: a test';
  assert (select kind from public.fc_exams_list_published_exams(v_format) where exam_id = (select a_practice from t.kept)) = 'practice', 'the snapshot kind';
end $$;

rollback;
