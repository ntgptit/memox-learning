-- Exam settings on an attempt and practice on a test (docs/product/features/2026-12-17-exam-attempt-settings-design.md).
--   ...a1 admin  ...a3 learner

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
\ir exam-fixture.psql

create table t.kept (format uuid, exam uuid, version uuid, listening text, l1 text, l2 text, r1 text, r2 text);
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
insert into public.curated_decks (id, first_language_id, second_language_id, first_name, source_id, status, version, published_at) values
  ('00000000-0000-4000-8000-0000000000d1', (select min(id) from public.languages), (select max(id) from public.languages), 'Exam words', '00000000-0000-4000-8000-0000000000b1', 'published', 1, now());

-- The admin builds and publishes the exam.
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
  v_exam := t.test_exam('mock-1', 'Mock exam 1', v_blueprint, $j$[
    {"skill":"listening","body":"Listen and choose.","media_id":"00000000-0000-4000-8000-0000000000c1","transcript":"Man: hello.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"L1?","points":2,"options":["a","b"],"correct":1,"explanation":"Because a."},
      {"type":"mcq","prompt":"L2?","points":2,"options":["a","b","c"],"correct":3}]},
    {"skill":"reading","body":"A short text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"R1?","points":3,"options":["x","y"],"correct":2},
      {"type":"fill","prompt":"R2?","points":3,"correct":["Seoul"],"explanation":"The capital."}]}]$j$);
  perform t.expect_error(format($q$select public.fc_exams_set_exam_vocabulary(%L, gen_random_uuid())$q$, v_exam), '23503');
  perform t.expect_error($q$select public.fc_exams_set_exam_vocabulary(gen_random_uuid(), null)$q$, '22023');
  perform public.fc_exams_set_exam_vocabulary(v_exam, '00000000-0000-4000-8000-0000000000d1');
  update t.kept set format = v_format, exam = v_exam, version = public.fc_exams_publish_exam(v_exam), listening = 'g1', l1 = 'q1', l2 = 'q2', r1 = 'q3', r2 = 'q4';
end $$;


set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);

-- Exam settings (TPK-CLI-50..54, TPK-KIND-02 as changed 2026-12-17), run by scripts/test-db.sh.
-- 1. A test is taken as a practice attempt by a learner; a practice exam still refuses a mock attempt.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', '20000000-0000-4000-8000-000000000001', 'version_id', k.version, 'mode', 'practice', 'skill', 'reading', 'status', 'in_progress',
    'started_at', '2026-12-17T08:00:00Z', 'last_activity_at', '2026-12-17T08:00:00Z',
    'settings', jsonb_build_object('timed', true, 'auto_submit', false, 'check_each', false, 'strict_audio', false), 'active_ms', 5000,
    'answers', '[]'::jsonb)) = 'saved', 'a practice attempt on a test';
  perform t.kind(k.version, 'practice');
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'mode', 'mock', 'skill', null, 'status', 'in_progress', 'started_at', '2026-12-17T08:00:00Z', 'answers', '[]'::jsonb))$q$, k.version), '23514');
  perform t.kind(k.version, 'test');
end $$;

-- 2. The settings are kept as created; the time used only grows; bad shapes are refused.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', '20000000-0000-4000-8000-000000000001', 'version_id', k.version, 'mode', 'practice', 'skill', 'reading', 'status', 'in_progress',
    'started_at', '2026-12-17T08:00:00Z', 'last_activity_at', '2026-12-17T08:01:00Z',
    'settings', jsonb_build_object('timed', false, 'auto_submit', false, 'check_each', true, 'strict_audio', false), 'active_ms', 3000,
    'answers', '[]'::jsonb)) = 'saved', 'saved again';
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'mode', 'practice', 'skill', 'reading', 'status', 'in_progress', 'started_at', '2026-12-17T08:00:00Z', 'settings', '[1]'::jsonb, 'answers', '[]'::jsonb))$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'mode', 'practice', 'skill', 'reading', 'status', 'in_progress', 'started_at', '2026-12-17T08:00:00Z', 'settings', '{"timed":true,"extra":1}'::jsonb, 'answers', '[]'::jsonb))$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'mode', 'practice', 'skill', 'reading', 'status', 'in_progress', 'started_at', '2026-12-17T08:00:00Z', 'settings', '{"timed":"yes"}'::jsonb, 'answers', '[]'::jsonb))$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'mode', 'practice', 'skill', 'reading', 'status', 'in_progress', 'started_at', '2026-12-17T08:00:00Z', 'active_ms', -1, 'answers', '[]'::jsonb))$q$, k.version), '22023');
end $$;
reset role;
do $$ begin
  assert (select settings ->> 'timed' from public.exam_attempts where id = '20000000-0000-4000-8000-000000000001') = 'true', 'the settings stay as created';
  assert (select settings ->> 'check_each' from public.exam_attempts where id = '20000000-0000-4000-8000-000000000001') = 'false', 'every item stays';
  assert (select active_ms from public.exam_attempts where id = '20000000-0000-4000-8000-000000000001') = 5000, 'an older time used does not win';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform public.fc_exams_save_attempt(jsonb_build_object(
    'id', '20000000-0000-4000-8000-000000000001', 'version_id', k.version, 'mode', 'practice', 'skill', 'reading', 'status', 'in_progress',
    'started_at', '2026-12-17T08:00:00Z', 'last_activity_at', '2026-12-17T08:02:00Z', 'active_ms', 8000, 'answers', '[]'::jsonb));
  -- An attempt from before the settings: no settings, no time used.
  perform public.fc_exams_save_attempt(jsonb_build_object(
    'id', '20000000-0000-4000-8000-000000000002', 'version_id', k.version, 'mode', 'mock', 'skill', null, 'status', 'in_progress',
    'started_at', '2026-12-17T08:00:00Z', 'deadline_at', '2026-12-17T08:02:30Z', 'answers', '[]'::jsonb));
end $$;
reset role;
do $$ begin
  assert (select active_ms from public.exam_attempts where id = '20000000-0000-4000-8000-000000000001') = 8000, 'a later time used wins';
  assert (select settings from public.exam_attempts where id = '20000000-0000-4000-8000-000000000002') is null, 'no settings: an attempt of the old kind';
  assert (select active_ms from public.exam_attempts where id = '20000000-0000-4000-8000-000000000002') = 0, 'no time used';
end $$;

rollback;
select 'exam-attempt-settings: ok' as result;
