-- Learning and exams offline (docs/architecture/offline-sync.md, step 2; migration 20261112020000_exam_offline_sync), run by
-- scripts/test-db.sh. The app grades an attempt and uploads it whole with exam_save_attempt; the server checks and stores.
--   ...a1 admin  ...a3 learner  ...a4 another learner
--   The exam (as in exam-attempts.sql): listening q1 (mcq 2 points), q2 (mcq 2 points); reading q3 (mcq 3 points), q4 (fill 3 points).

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

create table t.kept (format uuid, exam uuid, version uuid, listening text, l1 text, l2 text, r1 text, r2 text, practice uuid, mock uuid, late uuid);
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


-- 1. The content of a version is copied when it is published, and never changes.
reset role;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert (select snapshot from public.exam_version_contents where version_id = k.version) = (select snapshot from public.exam_versions where id = k.version), 'the content is the published snapshot';
  perform t.expect_error(format($q$update public.exam_version_contents set snapshot = '{}' where version_id = %L$q$, k.version), '23514');
  perform t.expect_error(format($q$delete from public.exam_version_contents where version_id = %L$q$, k.version), '23514');
end $$;

-- 2. The tables the learner site reads are replicated; clients still have no privilege on them.
do $$
declare v_table text;
begin
  foreach v_table in array array['exam_formats', 'exams', 'exam_versions', 'exam_scoring_scales', 'exam_scoring_bands', 'exam_version_contents',
    'exam_version_keys', 'exam_version_transcripts', 'exam_version_index', 'exam_attempts', 'exam_attempt_answers', 'exam_results',
    'exam_question_marks', 'deck_curated_origins', 'curated_decks', 'curated_cards', 'curated_deck_tags', 'content_tags', 'content_sources'] loop
    assert exists (select 1 from pg_publication_tables where pubname = 'powersync' and schemaname = 'public' and tablename = v_table), format('%s is replicated', v_table);
  end loop;
  assert not exists (select 1 from pg_publication_tables where pubname = 'powersync' and tablename in ('questions', 'question_answer_keys', 'exam_items', 'admin_audit_logs', 'app_settings')),
    'the question bank, drafts and admin tables stay on the server';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.exam_version_contents$q$, '42501');
  perform t.expect_error($q$insert into public.exam_attempts (user_id, version_id, mode) values ('00000000-0000-4000-8000-0000000000a3', gen_random_uuid(), 'mock')$q$, '42501');
end $$;

-- 3. A practice attempt made on the device: created with its answers; a checked answer is locked; an older save loses.
-- TPK-KIND-02 (as changed 2026-12-17): a test takes practice attempts too (exam-attempt-settings.test.sql); the exam is switched to
-- practice here, where it refuses a new mock attempt, and back to a test after this section (TPK-KIND-05).
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.kind(k.version, 'practice');
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'mode', 'mock', 'skill', null, 'status', 'in_progress', 'started_at', '2026-11-12T08:00:00Z', 'answers', '[]'::jsonb))$q$, k.version), '23514');
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', '10000000-0000-4000-8000-000000000001', 'version_id', k.version, 'mode', 'practice', 'skill', 'listening', 'status', 'in_progress',
    'started_at', '2026-11-12T08:00:00Z', 'deadline_at', null, 'submitted_at', null, 'last_activity_at', '2026-11-12T08:01:00Z',
    'answers', jsonb_build_array(
      jsonb_build_object('question_ref', 'q1', 'answer', 1, 'time_ms', 4000, 'checked_at', '2026-11-12T08:00:30Z', 'is_correct', true, 'saved_at', '2026-11-12T08:00:30Z'),
      jsonb_build_object('question_ref', 'q2', 'answer', 2, 'time_ms', 3000, 'checked_at', null, 'is_correct', null, 'saved_at', '2026-11-12T08:01:00Z')
    )
  )) = 'saved', 'a new attempt is saved';
  -- The same attempt again, later on another device: q1 tries to change after it was checked, q2 arrives with an older save.
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', '10000000-0000-4000-8000-000000000001', 'version_id', k.version, 'mode', 'practice', 'skill', 'listening', 'status', 'in_progress',
    'started_at', '2026-11-12T08:00:00Z', 'submitted_at', null, 'last_activity_at', '2026-11-12T08:00:50Z',
    'answers', jsonb_build_array(
      jsonb_build_object('question_ref', 'q1', 'answer', 2, 'time_ms', 9000, 'checked_at', '2026-11-12T08:02:00Z', 'is_correct', false, 'saved_at', '2026-11-12T08:02:00Z'),
      jsonb_build_object('question_ref', 'q2', 'answer', 3, 'time_ms', 1000, 'saved_at', '2026-11-12T08:00:10Z')
    )
  )) = 'saved', 'saving again is harmless';
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', '10000000-0000-4000-8000-000000000001', 'version_id', %L, 'mode', 'practice', 'skill', 'listening', 'status', 'in_progress', 'started_at', '2026-11-12T08:00:00Z', 'answers', jsonb_build_array(jsonb_build_object('question_ref', 'q3', 'answer', 1))))$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', '10000000-0000-4000-8000-000000000001', 'version_id', %L, 'mode', 'practice', 'skill', 'listening', 'status', 'in_progress', 'started_at', '2026-11-12T08:00:00Z', 'answers', jsonb_build_array(jsonb_build_object('question_ref', 'q1', 'answer', 'text'))))$q$, k.version), '22023');
  perform t.kind(k.version, 'test');
end $$;

reset role;
do $$ begin
  assert (select answer from public.exam_attempt_answers where attempt_id = '10000000-0000-4000-8000-000000000001' and question_ref = 'q1') = '1'::jsonb, 'a checked answer is locked';
  assert (select is_correct from public.exam_attempt_answers where attempt_id = '10000000-0000-4000-8000-000000000001' and question_ref = 'q1'), 'with its check';
  assert (select answer from public.exam_attempt_answers where attempt_id = '10000000-0000-4000-8000-000000000001' and question_ref = 'q2') = '2'::jsonb, 'an older save does not replace a newer one';
  assert (select count(*) from public.exam_attempt_answers where attempt_id = '10000000-0000-4000-8000-000000000001' and user_id = '00000000-0000-4000-8000-0000000000a3') = 2, 'every answer row carries its owner';
  assert (select last_activity_at from public.exam_attempts where id = '10000000-0000-4000-8000-000000000001') = '2026-11-12T08:01:00Z', 'the last activity never moves back';
  -- The owner comes from the attempt, whatever is written.
  update public.exam_attempt_answers set user_id = '00000000-0000-4000-8000-0000000000a4' where attempt_id = '10000000-0000-4000-8000-000000000001';
  assert (select count(*) from public.exam_attempt_answers where user_id = '00000000-0000-4000-8000-0000000000a4') = 0, 'a row cannot be given to someone else';
end $$;
set local role authenticated;

-- 4. Closing: the app's result is stored once, and checked against the exam; a closed attempt never changes.
do $$
declare k t.kept := (select kept from t.kept kept);
  v_result jsonb := '{"total_score": 2, "max_score": 4, "correct_count": 1, "answered_count": 2, "question_count": 2, "level": null, "duration_ms": 7000,
    "section_scores": [{"skill": "listening", "score": 2, "max_score": 4, "correct": 1, "total": 2, "answered": 2, "time_ms": 7000}], "detail": [], "graded_at": "2026-11-12T08:03:00Z"}';
  v_closed jsonb := jsonb_build_object('id', '10000000-0000-4000-8000-000000000001', 'version_id', k.version, 'mode', 'practice', 'skill', 'listening',
    'status', 'submitted', 'started_at', '2026-11-12T08:00:00Z', 'submitted_at', '2026-11-12T08:03:00Z', 'answers', '[]'::jsonb);
begin
  perform t.expect_error(format('select public.fc_exams_save_attempt(%L)', v_closed || jsonb_build_object('result', v_result || '{"total_score": 5}')), '23514');
  perform t.expect_error(format('select public.fc_exams_save_attempt(%L)', v_closed || jsonb_build_object('result', v_result || '{"max_score": 10}')), '23514');
  perform t.expect_error(format('select public.fc_exams_save_attempt(%L)', v_closed || jsonb_build_object('result', v_result || '{"level": 1}')), '23514');
  assert public.fc_exams_save_attempt(v_closed || jsonb_build_object('result', v_result)) = 'saved', 'a submitted attempt is stored with its result';
  assert public.fc_exams_save_attempt(v_closed || jsonb_build_object('result', v_result || '{"total_score": 4, "correct_count": 2}')) = 'closed', 'a closed attempt never changes';
end $$;

reset role;
do $$ begin
  assert (select status from public.exam_attempts where id = '10000000-0000-4000-8000-000000000001') = 'submitted', 'the attempt is closed';
  assert (select (total_score, user_id) from public.exam_results where attempt_id = '10000000-0000-4000-8000-000000000001') = (2, '00000000-0000-4000-8000-0000000000a3'::uuid), 'its result is the first one sent, with its owner';
  assert (select scale_id from public.exam_results where attempt_id = '10000000-0000-4000-8000-000000000001') = (select scale_id from public.exam_versions v join public.exam_attempts a on a.version_id = v.id where a.id = '10000000-0000-4000-8000-000000000001'), 'on the scale of its version';
end $$;
set local role authenticated;

-- 5. Two devices started the same mock offline: the server keeps both open (20261112030000), each closed on its own.
do $$
declare k t.kept := (select kept from t.kept kept);
  v_mock jsonb := jsonb_build_object('version_id', k.version, 'mode', 'mock', 'skill', null, 'status', 'in_progress',
    'started_at', '2026-11-12T09:00:00Z', 'deadline_at', '2026-11-12T09:02:30Z', 'answers', '[]'::jsonb);
  v_result jsonb := '{"total_score": 0, "max_score": 10, "correct_count": 0, "answered_count": 0, "question_count": 4, "level": 0, "duration_ms": 150000,
    "section_scores": [], "detail": []}';
begin
  assert public.fc_exams_save_attempt(v_mock || '{"id": "10000000-0000-4000-8000-000000000002"}') = 'saved', 'the first open attempt is stored';
  assert public.fc_exams_save_attempt(v_mock || '{"id": "10000000-0000-4000-8000-000000000003"}') = 'saved', 'a second open one of the same scope is stored too';
  assert public.fc_exams_save_attempt(v_mock || jsonb_build_object('id', '10000000-0000-4000-8000-000000000003', 'status', 'expired', 'submitted_at', '2026-11-12T09:02:30Z', 'result', v_result)) = 'saved',
    'once closed it is stored';
  -- 5b. The other device closed it as expired with fewer answers, then the device that submitted in time comes online: its paper counts.
  assert public.fc_exams_save_attempt(v_mock || jsonb_build_object('id', '10000000-0000-4000-8000-000000000003', 'status', 'submitted', 'submitted_at', '2026-11-12T09:30:00Z',
    'result', v_result || '{"total_score": 2, "correct_count": 1, "answered_count": 1}')) = 'closed', 'a paper submitted after the deadline does not replace an expired one';
  assert public.fc_exams_save_attempt(v_mock || jsonb_build_object('id', '10000000-0000-4000-8000-000000000003', 'status', 'submitted', 'submitted_at', '2026-11-12T09:02:00Z',
    'answers', jsonb_build_array(jsonb_build_object('question_ref', 'q1', 'answer', 1, 'time_ms', 4000, 'saved_at', '2026-11-12T09:01:00Z')),
    'result', v_result || '{"total_score": 2, "correct_count": 1, "answered_count": 1}')) = 'saved', 'a paper submitted in time replaces an expired one';
  assert public.fc_exams_save_attempt(v_mock || jsonb_build_object('id', '10000000-0000-4000-8000-000000000003', 'status', 'submitted', 'submitted_at', '2026-11-12T09:02:00Z',
    'result', v_result)) = 'closed', 'a submitted paper is final';
  assert public.fc_exams_save_attempt(v_mock || jsonb_build_object('id', '10000000-0000-4000-8000-000000000003', 'status', 'expired', 'submitted_at', '2026-11-12T09:02:30Z',
    'result', v_result)) = 'closed', 'also against a late expiry';
  -- Another learner cannot touch it.
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
  perform t.expect_error(format('select public.fc_exams_save_attempt(%L)', v_mock || '{"id": "10000000-0000-4000-8000-000000000002"}'), '42501');
  perform set_config('request.jwt.claim.sub', '', true);
  perform t.expect_error(format('select public.fc_exams_save_attempt(%L)', v_mock || '{"id": "10000000-0000-4000-8000-000000000004"}'), '42501');
end $$;

reset role;
do $$ begin
  assert (select status from public.exam_attempts where id = '10000000-0000-4000-8000-000000000003') = 'submitted', 'the paper submitted in time is kept';
  assert (select (total_score, answered_count) from public.exam_results where attempt_id = '10000000-0000-4000-8000-000000000003') = (2, 1), 'with its own result';
  assert (select count(*) from public.exam_attempt_answers where attempt_id = '10000000-0000-4000-8000-000000000003') = 1, 'and its own answers';
end $$;
do $$ begin
  assert (select level from public.exam_results where attempt_id = '10000000-0000-4000-8000-000000000003') = 0, 'a mock result keeps its level';
  assert (select count(*) from public.exam_attempts where user_id = '00000000-0000-4000-8000-0000000000a3' and mode = 'mock') = 2, 'both attempts are on the server';
end $$;

-- 5b. Extending deadline_at persists on update, and discarding another attempt does not prematurely expire an offline mock.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
  v_open_other uuid := '10000000-0000-4000-8000-000000000005';
  v_result jsonb := '{"total_score": 5, "max_score": 10, "correct_count": 2, "answered_count": 2, "question_count": 4, "level": 1, "duration_ms": 90000,
    "section_scores": [], "detail": []}';
begin
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', '10000000-0000-4000-8000-000000000002', 'version_id', k.version, 'mode', 'mock', 'skill', null, 'status', 'in_progress',
    'started_at', '2026-11-12T09:00:00Z', 'deadline_at', '2026-11-12T09:03:00Z', 'answers', '[]'::jsonb
  )) = 'saved', 'extending deadline_at is accepted';
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', '10000000-0000-4000-8000-000000000002', 'version_id', k.version, 'mode', 'mock', 'skill', null, 'status', 'in_progress',
    'started_at', '2026-11-12T09:00:00Z', 'deadline_at', '2026-11-12T09:02:00Z', 'answers', '[]'::jsonb
  )) = 'saved', 'an older deadline_at does not shrink the stored deadline';
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', v_open_other, 'version_id', k.version, 'mode', 'mock', 'skill', null, 'status', 'in_progress',
    'started_at', '2026-11-12T09:10:00Z', 'deadline_at', '2026-11-12T09:12:30Z', 'answers', '[]'::jsonb
  )) = 'saved', 'another open mock is saved';
  perform public.fc_exams_discard_attempt(v_open_other);
  assert public.fc_exams_save_attempt(jsonb_build_object(
    'id', '10000000-0000-4000-8000-000000000002', 'version_id', k.version, 'mode', 'mock', 'skill', null, 'status', 'submitted',
    'started_at', '2026-11-12T09:00:00Z', 'deadline_at', '2026-11-12T09:03:00Z', 'submitted_at', '2026-11-12T09:02:55Z',
    'answers', jsonb_build_array(jsonb_build_object('question_ref', 'q1', 'answer', 1, 'time_ms', 2000)),
    'result', v_result
  )) = 'saved', 'the offline mock still accepts its final result after another attempt was discarded';
end $$;
reset role;
do $$ begin
  assert (select deadline_at from public.exam_attempts where id = '10000000-0000-4000-8000-000000000002') = '2026-11-12T09:03:00Z', 'deadline_at kept the extended timestamp';
  assert (select status from public.exam_attempts where id = '10000000-0000-4000-8000-000000000002') = 'submitted', 'offline mock kept submitted status';
  assert (select total_score from public.exam_results where attempt_id = '10000000-0000-4000-8000-000000000002') = 5, 'offline mock kept the learner score';
end $$;

-- 6. An editor's trial (TPK-TRY-01..04) never reaches a learner: its version is not copied for download, and nobody
-- uploads an attempt on it; it can still be removed when the trial ends.
reset role;
insert into public.exam_versions (exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score,
  total_seconds, published_by, unpublished_at, trial)
select exam_id, version + 1, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, published_by, now(), true
from public.exam_versions where id = (select version from t.kept);
do $$
declare v_trial uuid := (select id from public.exam_versions where trial);
begin
  assert not exists (select 1 from public.exam_version_contents where version_id = v_trial), 'a trial version is not copied for download';
  perform public.fc_exams_purge_trials(array[v_trial]);
  assert not exists (select 1 from public.exam_versions where id = v_trial), 'and the trial can still be removed';
end $$;
insert into public.exam_versions (exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score,
  total_seconds, published_by, unpublished_at, trial)
select exam_id, version + 1, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds, published_by, now(), true
from public.exam_versions where id = (select version from t.kept);
create table t.trial as select id from public.exam_versions where trial;
grant select on t.trial to public;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error(format($q$select public.fc_exams_save_attempt(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'mode', 'mock', 'status', 'in_progress', 'started_at', '2026-11-12T10:00:00Z', 'deadline_at', '2026-11-12T10:02:30Z', 'answers', '[]'::jsonb))$q$,
    (select id from t.trial)), '23514');
end $$;

-- The admin tries the published exam and submits. The trial attempt, its answers and its result all carry the flag, so the
-- user_exams stream (powersync/sync-config.yaml: trial = false on the three tables) keeps every row of it off the admin's own
-- device, and out of the exam figures of the learner site (CODE-002, TPK-TRY-03).
reset role;
create table t.tried (attempt uuid);
grant all on t.tried to public;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_attempt uuid := (public.fc_exams_start_trial((select exam from t.kept), 'mock') -> 'attempt' ->> 'id')::uuid;
begin
  insert into t.tried values (v_attempt);
  assert public.fc_exams_save_answer(v_attempt, 'q1', '1', 1000) ->> 'status' = 'saved', 'the trial saves an answer';
  assert public.fc_exams_save_answer(v_attempt, 'q4', '"Seoul"', 1000) ->> 'status' = 'saved', 'and another';
  assert public.fc_exams_submit_attempt(v_attempt) ->> 'status' = 'submitted', 'the trial is submitted and graded';
end $$;

reset role;
create function t.assert_trial_follows_attempt(p_when text) returns void language plpgsql as $$
declare
  v_trial uuid := (select attempt from t.tried);
  v_real uuid := '10000000-0000-4000-8000-000000000001';
begin
  assert (select trial from public.exam_attempts where id = v_trial) and not (select trial from public.exam_attempts where id = v_real), 'one trial attempt and one real attempt';
  assert (select count(*) = 2 and bool_and(trial) from public.exam_attempt_answers where attempt_id = v_trial), format('%s: the answers of a trial attempt are trial rows', p_when);
  assert (select trial from public.exam_results where attempt_id = v_trial), format('%s: the result of a trial attempt is a trial row', p_when);
  assert (select count(*) = 2 and not bool_or(trial) from public.exam_attempt_answers where attempt_id = v_real), format('%s: the answers of a learner''s attempt are not', p_when);
  assert not (select trial from public.exam_results where attempt_id = v_real), format('%s: nor is its result', p_when);
  assert not exists (
    select 1 from public.exam_attempt_answers c join public.exam_attempts a on a.id = c.attempt_id where c.trial <> a.trial
    union all
    select 1 from public.exam_results r join public.exam_attempts a on a.id = r.attempt_id where r.trial <> a.trial
  ), format('%s: every answer and result carries the flag of its attempt', p_when);
  -- The flag comes from the attempt, whatever is written; a graded result still never changes; an attempt keeps the flag it was
  -- created with, since its rows were written with it.
  update public.exam_attempt_answers set trial = false where attempt_id = v_trial;
  assert (select bool_and(trial) from public.exam_attempt_answers where attempt_id = v_trial), format('%s: an answer cannot leave the flag of its attempt', p_when);
  assert (select tgenabled from pg_trigger where tgrelid = 'public.exam_results'::regclass and tgname = 'exam_results_frozen') = 'O', format('%s: exam_results_frozen is switched on', p_when);
  perform t.expect_error(format($q$update public.exam_results set trial = false where attempt_id = %L$q$, v_trial), '23514');
  perform t.expect_error(format($q$update public.exam_results set total_score = total_score where attempt_id = %L$q$, v_real), '23514');
  perform t.expect_error(format($q$update public.exam_attempts set trial = false where id = %L$q$, v_trial), '23514');
  perform t.expect_error(format($q$update public.exam_attempts set trial = true where id = %L$q$, v_real), '23514');
end $$;
do $$ begin
  perform t.assert_trial_follows_attempt('written after the migration');
  -- The publication replicates whole rows of the two tables (no column list), so the stream can filter on the new column.
  assert not exists (
    select 1 from pg_publication_rel pr join pg_publication p on p.oid = pr.prpubid
    where p.pubname = 'powersync' and pr.prrelid in ('public.exam_attempt_answers'::regclass, 'public.exam_results'::regclass) and pr.prattrs is not null
  ), 'the powersync publication has no column list on the answers and results';
end $$;

-- 7. Production holds graded trials written before the flag existed. The rollback of migration
-- 20261212130000_add_exams_trial_to_attempt_children puts the tables, the trigger and the two trigger functions back as they
-- were, so the rows above are again rows without a flag. The migration file itself then runs on them, twice: it fills the flag
-- from the attempt, gets its UPDATE of exam_results past exam_results_frozen and leaves that trigger switched on; a second run
-- changes nothing.
-- Keep the rollback here equal to the one in docs/defects/2026-12-12-m24-review-trial-children-synced.yaml (there it also has
-- begin, set local lock_timeout and commit). When a later migration changes these objects again, remove this section: by then
-- this migration has run in production.
lock table public.exam_attempt_answers, public.exam_results in access exclusive mode;
create or replace trigger exam_attempt_answers_owner before insert or update of attempt_id, user_id on public.exam_attempt_answers
  for each row execute function private.fc_exams_guard_row_owner_trigger();
create or replace function private.fc_exams_guard_row_owner_trigger() returns trigger
    language plpgsql security definer
    set search_path to ''
    as $$
begin
  new.user_id := (select a.user_id from public.exam_attempts a where a.id = new.attempt_id);
  return new;
end;
$$;
create or replace function private.fc_exams_guard_attempts_trial_trigger() returns trigger
    language plpgsql
    set search_path to ''
    as $$
begin
  if not new.trial and exists (select 1 from public.exam_versions v where v.id = new.version_id and v.trial) then
    raise exception 'an attempt on a trial version is a trial' using errcode = '23514';
  end if;
  return new;
end;
$$;
comment on function private.fc_exams_guard_row_owner_trigger() is '
domain: exams
primary_entity: row_owner
purpose: Trigger: guard row owner
reads: exam_attempts
writes: none
access: trigger
sync_impact: none
';
comment on function private.fc_exams_guard_attempts_trial_trigger() is '
domain: exams
primary_entity: attempts_trial
purpose: Trigger: guard attempts trial
reads: exam_versions
writes: none
access: trigger
sync_impact: none
';
alter table public.exam_attempt_answers drop column if exists trial;
alter table public.exam_results drop column if exists trial;
do $$ begin
  assert not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name in ('exam_attempt_answers', 'exam_results') and column_name = 'trial'),
    'after the rollback the two tables have no flag';
  assert (select count(*) from public.exam_results r join public.exam_attempts a on a.id = r.attempt_id where a.trial) = 1, 'and a graded trial is waiting for the migration';
end $$;

\ir ../../migrations/20261212130000_add_exams_trial_to_attempt_children.sql
select t.assert_trial_follows_attempt('filled by the migration');
\ir ../../migrations/20261212130000_add_exams_trial_to_attempt_children.sql
select t.assert_trial_follows_attempt('after a second run of the migration');

rollback;
select 'exam-offline-sync: ok' as result;
