-- Learners report a problem with a question (WBS-EXM-P1-05, migration 20261216160000_create_exam_question_reports), run by
-- scripts/test-db.sh.
--   ...a1 admin  ...a3 learner  ...a4 another learner
--   The exam: listening q1, q2; reading q3, q4 (as in exam-offline-sync.test.sql).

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

create table t.kept (exam uuid, version uuid, first_report uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000a4', 'other@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a1', 'admin');
insert into public.content_sources (id, name, license, license_note) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored', null);
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1.mp3', 'audio', 'audio/mpeg', 1000, 'clip.mp3', 'published', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_format uuid := t.topik_i();
  v_blueprint uuid := t.test_frame(
    '[{"skill":"listening","question_count":2,"duration_seconds":60,"max_score":4},{"skill":"reading","question_count":2,"duration_seconds":90,"max_score":6}]',
    '[{"level":0,"min_total":0},{"level":1,"min_total":4},{"level":2,"min_total":8}]');
  v_exam uuid;
begin
  v_exam := t.test_exam('report-1', 'Report exam 1', v_blueprint, $j$[
    {"skill":"listening","body":"Listen and choose.","media_id":"00000000-0000-4000-8000-0000000000c1","transcript":"Man: hello.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"L1?","points":2,"options":["a","b"],"correct":1},
      {"type":"mcq","prompt":"L2?","points":2,"options":["a","b","c"],"correct":3}]},
    {"skill":"reading","body":"A short text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"R1?","points":3,"options":["x","y"],"correct":2},
      {"type":"fill","prompt":"R2?","points":3,"correct":["Seoul"]}]}]$j$);
  update t.kept set exam = v_exam, version = public.fc_exams_publish_exam(v_exam);
end $$;

-- 1. Clients cannot read or write the table directly.
do $$
begin
  perform t.expect_error($q$select count(*) from public.exam_question_reports$q$, '42501');
  perform t.expect_error($q$insert into public.exam_question_reports (user_id, exam_id, version_id, question_ref, reason) values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'q1', 'typo')$q$, '42501');
end $$;

-- 2. A signed-in learner reports a question; reporting it again updates the open report instead of adding one.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare
  k t.kept := (select kept from t.kept kept);
  v_first uuid;
  v_again uuid;
begin
  v_first := public.fc_exams_report_question_issue(k.version, 'q1', 'wrong_key', '  The key looks wrong.  ');
  assert v_first is not null, 'a report has an id';
  v_again := public.fc_exams_report_question_issue(k.version, 'q1', 'typo', 'Actually a typo.');
  assert v_again = v_first, 'reporting the same question again updates the open report';
  perform public.fc_exams_report_question_issue(k.version, 'q2', 'audio_issue');
  update t.kept set first_report = v_first;
end $$;

-- 3. Wrong input is refused.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_report_question_issue(%L, 'q1', 'boring')$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_report_question_issue(%L, 'q1', null)$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_report_question_issue(%L, 'q1', 'other', %L)$q$, k.version, repeat('x', 501)), '22023');
  perform t.expect_error(format($q$select public.fc_exams_report_question_issue(%L, 'q99', 'typo')$q$, k.version), '22023');
  perform t.expect_error($q$select public.fc_exams_report_question_issue(gen_random_uuid(), 'q1', 'typo')$q$, '22023');
end $$;

-- 4. Another learner has an own report on the same question.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_report_question_issue(k.version, 'q1', 'image_issue') <> k.first_report, 'each learner has an own report';
end $$;

-- 5. Without a session nothing is reported.
select set_config('request.jwt.claim.sub', '', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_report_question_issue(%L, 'q1', 'typo')$q$, k.version), '42501');
end $$;
reset role;
set local role anon;
do $$
begin
  perform t.expect_error($q$select public.fc_exams_report_question_issue(gen_random_uuid(), 'q1', 'typo')$q$, '42501');
end $$;

-- 6. What was stored, and a closed report lets the learner open a new one.
reset role;
do $$
declare
  k t.kept := (select kept from t.kept kept);
  r public.exam_question_reports;
begin
  select * into r from public.exam_question_reports where id = k.first_report;
  assert r.user_id = '00000000-0000-4000-8000-0000000000a3' and r.exam_id = k.exam and r.reason = 'typo' and r.detail = 'Actually a typo.' and r.status = 'open', 'the open report was updated';
  assert (select count(*) from public.exam_question_reports) = 3, 'three reports in all';
  perform t.expect_error(format($q$update public.exam_question_reports set reason = 'boring' where id = %L$q$, k.first_report), '23514');
  update public.exam_question_reports set status = 'resolved' where id = k.first_report;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_report_question_issue(k.version, 'q1', 'other', 'Still wrong.') <> k.first_report, 'a resolved report is kept and a new one is opened';
end $$;

-- 7. A trial version is never reported.
reset role;
set local session_replication_role = replica;
update public.exam_versions set trial = true, unpublished_at = coalesce(unpublished_at, now()) where id = (select version from t.kept);
set local session_replication_role = origin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_report_question_issue(%L, 'q3', 'typo')$q$, k.version), '22023');
end $$;

rollback;
