-- A teacher's own exams: drafts, preview, trials, no publishing yet (WBS-EDU-BE-012, migration 20261114110000_edu_personal_exams.sql;
-- EDU_PLATFORM E9, E21, E30, QB-01, AC-19). Run by scripts/test-db.sh with every migration applied.
--   ...e1 admin   ...e2 teacher A   ...e3 teacher B   ...e4 learner

begin;

create schema t;
-- TPK-KIND (2026-12-08): data made before an exam had one kind (a practice assignment or attempt on what is now a test) is
-- set up by switching the exam's kind around its creation; t.kind takes the exam or one of its versions.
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
\ir exam-fixture.psql
grant execute on function t.expect_error(text, text) to public;
create table t.kept (blueprint uuid, retired uuid, system_group uuid, a_group uuid, a_exam uuid, b_exam uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'b@example.test'),
  ('00000000-0000-4000-8000-0000000000e4', 'l@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin'),
  ('00000000-0000-4000-8000-0000000000e2', 'teacher'),
  ('00000000-0000-4000-8000-0000000000e3', 'teacher');
insert into public.content_sources (id, name, license) values ('00000000-0000-4000-8000-00000000b001', 'Our team', 'self_authored');

-- A retired frame, an active one (1 reading question, 3 points) and a system exam on it.
reset role;
update t.kept set
  retired = t.test_frame('[{"skill":"reading","question_count":1,"duration_seconds":90,"max_score":3}]', '[{"level":0,"min_total":0}]', 'retired'),
  blueprint = t.test_frame('[{"skill":"reading","question_count":1,"duration_seconds":90,"max_score":3}]', '[{"level":0,"min_total":0},{"level":1,"min_total":2}]');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
do $$
declare v_exam uuid := public.fc_exams_create_exam('Đề hệ thống', 'he-thong', (select blueprint from t.kept), null, false);
begin
  update t.kept set system_group = public.fc_exams_save_group(v_exam, null, '{"body":"System text."}');
end $$;

-- 1. A learner creates no exam; a teacher reads the active frames only.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e4', true);
select t.expect_error(format('select public.fc_exams_create_exam(%L, %L, %L, null, true)', 'x', 'x', (select blueprint from t.kept)), '42501');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
do $$ begin
  if not public.fc_exams_list_frames() @> jsonb_build_array(jsonb_build_object('blueprint_id', (select blueprint from t.kept))) then raise exception 'active frame missing'; end if;
  if public.fc_exams_list_frames() @> jsonb_build_array(jsonb_build_object('blueprint_id', (select retired from t.kept))) then raise exception 'retired frame listed'; end if;
end $$;
select t.expect_error(format('select public.fc_exams_create_exam(%L, %L, %L, null, true)', 'Cũ', 'cu', (select retired from t.kept)), '23514');

-- 2. Teacher A creates an exam on the frame and writes its group (QB-01: the group is the exam's own).
do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Đề của A', '  De-Rieng ', (select blueprint from t.kept), null, true);
  v_group uuid;
begin
  v_group := public.fc_exams_save_group(v_exam, null, '{"body":"Đoạn văn của A"}');
  perform public.fc_exams_save_question(v_exam, v_group, null, '{"type":"fill","prompt":"Thủ đô?","points":3,"accepted":["Seoul"]}');
  update t.kept set a_group = v_group, a_exam = v_exam;
  -- The system exam's group is not A's.
  perform t.expect_error(format($q$select public.fc_exams_save_question(%L, %L, null, '{"type":"fill","accepted":["x"]}')$q$, v_exam, (select system_group from t.kept)), '42501');
  if public.fc_exams_get_exam(v_exam) is null then raise exception 'owner cannot read the exam'; end if;
  if (public.fc_exams_list_my_exams() -> 0 ->> 'code') <> 'de-rieng' or (public.fc_exams_list_my_exams() -> 0 ->> 'group_count')::int <> 1 then
    raise exception 'my_list_exams wrong: %', public.fc_exams_list_my_exams();
  end if;
  perform public.fc_exams_update_exam(v_exam, 'Đề của A (sửa)', 'de-rieng', null, null);
  perform public.fc_exams_preview_exam(v_exam);
end $$;
-- The admin's list has no personal exam, and the admin cannot open, write, publish or delete one.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
do $$ begin
  if exists (select 1 from public.fc_exams_list_exams() where id = (select a_exam from t.kept)) then raise exception 'personal exam in the admin list'; end if;
  perform t.expect_error(format('select public.fc_exams_get_exam(%L)', (select a_exam from t.kept)), '42501');
  perform t.expect_error(format($q$select public.fc_exams_save_group(%L, null, '{}')$q$, (select a_exam from t.kept)), '42501');
  perform t.expect_error(format('select public.fc_exams_publish_exam(%L)', (select a_exam from t.kept)), '42501');
  perform t.expect_error(format('select public.fc_exams_delete_exam(%L)', (select a_exam from t.kept)), '42501');
end $$;

-- 3. Teacher B cannot read, change, try or delete A's exam (42501).
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e3', true);
select t.expect_error(format('select public.fc_exams_get_exam(%L)', (select a_exam from t.kept)), '42501');
select t.expect_error(format('select public.fc_exams_update_exam(%L, %L, %L, null, null)', (select a_exam from t.kept), 'x', 'x'), '42501');
select t.expect_error(format('select public.fc_exams_get_authoring(%L)', (select a_exam from t.kept)), '42501');
select t.expect_error(format('select public.fc_exams_delete_group(%L, %L)', (select a_exam from t.kept), (select a_group from t.kept)), '42501');
select t.expect_error(format('select public.fc_exams_preview_exam(%L)', (select a_exam from t.kept)), '42501');
select t.expect_error(format($q$select public.fc_exams_start_trial(%L, 'practice', 'reading')$q$, (select a_exam from t.kept)), '42501');
select t.expect_error(format('select public.fc_exams_delete_exam(%L)', (select a_exam from t.kept)), '42501');
select t.expect_error(format('select public.fc_exams_archive_my_exam(%L, true)', (select a_exam from t.kept)), '42501');
-- B may reuse A's code for an exam of their own (E18).
select public.fc_exams_create_exam('Đề của B', 'de-rieng', (select blueprint from t.kept), null, true);

-- 4. A tries the draft: a trial version (never synced) and a trial attempt; publishing is refused until 11.4.
select t.kind((select a_exam from t.kept), 'practice');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
do $$
declare v jsonb := public.fc_exams_start_trial((select a_exam from t.kept), 'practice', 'reading');
begin
  if v -> 'attempt' ->> 'id' is null then raise exception 'no trial attempt: %', v; end if;
end $$;
select t.expect_error(format('select public.fc_exams_publish_exam(%L)', (select a_exam from t.kept)), '42501');
reset role;
do $$ begin
  if exists (select 1 from public.exam_versions where exam_id = (select a_exam from t.kept) and not trial) then raise exception 'a personal exam was published'; end if;
  if not exists (select 1 from public.exam_versions where exam_id = (select a_exam from t.kept) and trial) then raise exception 'no trial version'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);

-- 5. A loses the teacher role: still archives and deletes their own exam (E30), cannot create another.
reset role;
delete from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000e2';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
select t.expect_error(format('select public.fc_exams_create_exam(%L, %L, %L, null, true)', 'Mới', 'moi', (select blueprint from t.kept)), '42501');
select public.fc_exams_archive_my_exam((select a_exam from t.kept), true);
do $$ begin
  if public.fc_exams_list_my_exams() -> 0 ->> 'archived_at' is null then raise exception 'not archived'; end if;
end $$;
select public.fc_exams_delete_exam((select a_exam from t.kept));
do $$ begin
  if jsonb_array_length(public.fc_exams_list_my_exams()) <> 0 then raise exception 'exam not deleted'; end if;
end $$;

-- 6. The helpers are not callable by clients.
select t.expect_error(format('select public.fc_exams_assert_exam_writable(%L)', (select blueprint from t.kept)), '42501');

reset role;
rollback;
select 'personal-exams: ok';
