-- Server-side rules of taking an exam (WBS 9.5, 9.6, 9.8; TPK-ATT-01..03, TPK-GRD-01..03, TPK-HIS-01..04, TPK-PRC-01..04, TPK-MRK-01),
-- run by scripts/test-db.sh.
--   ...a1 admin  ...a3 learner  ...a4 another learner
--   The exam: listening (L1 mcq 2 points, right 1; L2 mcq 2 points, right 3), reading (R1 mcq 3 points, right 2; R2 fill 3 points, "Seoul").
--   In the published version the questions are q1..q4 and the groups g1, g2. The exam has a word list (a published curated deck).
--   Levels: 0 from 0 points, 1 from 4, 2 from 8. now() does not move inside this transaction, so deadlines are moved by hand.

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

-- The transcript was copied into the version when it was published, and stays as it was: the group can change afterwards.
reset role;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert (select transcripts from public.exam_version_transcripts where version_id = k.version) = '{"g1": "Man: hello."}'::jsonb, 'the version keeps the transcripts of its groups, by group ref';
  update public.question_groups set transcript = 'changed later' where transcript = 'Man: hello.';
  perform t.expect_error(format($q$update public.exam_version_transcripts set transcripts = '{}' where version_id = %L$q$, k.version), '23514');
  perform t.expect_error(format($q$delete from public.exam_version_transcripts where version_id = %L$q$, k.version), '23514');
  assert (select snapshot::text from public.exam_versions where id = k.version) not like '%Man: hello%', 'the snapshot learners read holds no transcript';
end $$;
set local role authenticated;

-- 1. Signed out, nothing answers; signed in, the tables stay closed.
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_exams_list_formats()$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_start_attempt(gen_random_uuid(), 'mock')$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_get_my_attempt(gen_random_uuid())$q$, '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.exam_attempts$q$, '42501');
  perform t.expect_error($q$select * from public.exam_attempt_answers$q$, '42501');
  perform t.expect_error($q$select * from public.exam_results$q$, '42501');
  perform t.expect_error($q$select * from public.exam_question_marks$q$, '42501');
  perform t.expect_error($q$select * from public.exam_version_transcripts$q$, '42501');
  perform t.expect_error($q$select * from public.fc_exams_list_version_questions(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_get_transcript(gen_random_uuid(), 'g1')$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_grade_exam_attempt(gen_random_uuid(), 'submitted')$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_close_overdue_attempts()$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_check_answer_is_correct('mcq', '1', '1')$q$, '42501');
end $$;

-- The checks below read and adjust the tables to inspect what the RPCs wrote; clients have no such privilege (section 1 proved it).
reset role;
grant select, update, delete on public.exam_attempts, public.exam_attempt_answers, public.exam_results, public.exam_question_marks to authenticated;
grant select on public.exam_versions to authenticated;
do $$
declare v_table text;
begin
  foreach v_table in array array['exam_attempts', 'exam_attempt_answers', 'exam_results', 'exam_question_marks', 'exam_versions'] loop
    execute format('create policy t_all on public.%I for all to authenticated using (true) with check (true)', v_table);
  end loop;
end $$;
set local role authenticated;

-- 2. The catalogue: formats that have an open exam, and the exams of one.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert (select count(*) from public.fc_exams_list_formats()) = 1, 'only the format with an open exam is listed';
  assert (select skills from public.fc_exams_list_formats()) = array['listening', 'reading'] and (select level_min from public.fc_exams_list_formats()) = 1 and (select level_max from public.fc_exams_list_formats()) = 2, 'with its skills and levels';
  assert (select question_count from public.fc_exams_list_published_exams(k.format)) = 4 and (select my_attempts from public.fc_exams_list_published_exams(k.format)) = 0, 'the exam is listed, not attempted yet';
  assert (select features from public.fc_exams_list_published_exams(k.format)) = '{"explanations": true, "transcripts": true, "vocabulary_deck_id": "00000000-0000-4000-8000-0000000000d1"}'::jsonb, 'with what it offers beside its questions';
  assert (select count(*) from public.fc_exams_list_published_exams(gen_random_uuid())) = 0, 'another format has none';
end $$;

-- 3. Starting: the mode decides the scope.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'quiz')$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'mock', 'reading')$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'practice')$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'practice', 'writing')$q$, k.version), '22023');
  perform t.expect_error($q$select public.fc_exams_start_attempt(gen_random_uuid(), 'mock')$q$, '22023');
end $$;

-- TPK-KIND-02: the exam is a test, so it takes no practice attempt; the sections below switch its kind to take both, as before the split.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'practice', 'listening')$q$, k.version), '23514');
  perform t.kind(k.version, 'practice');
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'mock')$q$, k.version), '23514');
end $$;

-- 4. Practice (TPK-PRC-01): one section, each question checked on its own; only a checked question gives its answer away.
do $$
declare
  k t.kept := (select kept from t.kept kept);
  v_seen jsonb; v_attempt uuid; v_check jsonb; v_result jsonb;
begin
  v_seen := public.fc_exams_start_attempt(k.version, 'practice', 'listening');
  v_attempt := (v_seen -> 'attempt' ->> 'id')::uuid;
  assert jsonb_array_length(v_seen -> 'groups') = 1 and v_seen -> 'groups' -> 0 ->> 'skill' = 'listening' and jsonb_array_length(v_seen -> 'sections') = 1, 'the attempt holds its section only';
  assert v_seen -> 'groups' -> 0 -> 'questions' -> 1 @> '{"ref": "q2", "number": 2}' and jsonb_array_length(v_seen -> 'groups' -> 0 -> 'questions' -> 1 -> 'options') = 3, 'each question comes with its number and its options';
  assert v_seen -> 'attempt' ->> 'deadline_at' is null and v_seen ? 'server_now', 'practice has no deadline; the server tells its time';
  assert v_seen::text not like '%Because a.%' and v_seen::text not like '%Man: hello%' and not (v_seen::text like '%"correct"%'), 'no answer, explanation or transcript comes with the questions';
  assert (public.fc_exams_start_attempt(k.version, 'practice', 'listening') -> 'attempt' ->> 'id')::uuid = v_attempt, 'starting again returns the running attempt';

  perform t.expect_error(format($q$select public.fc_exams_save_answer(%L, %L, '1')$q$, v_attempt, k.r1), '22023');          -- not in the section
  perform t.expect_error(format($q$select public.fc_exams_save_answer(%L, %L, '"a"')$q$, v_attempt, k.l1), '22023');        -- wrong shape
  perform t.expect_error(format($q$select public.fc_exams_save_answer(%L, %L, '1.5')$q$, v_attempt, k.l1), '22023');
  perform t.expect_error(format($q$select public.fc_exams_check_answer(%L, %L, null)$q$, v_attempt, k.l2), '22023');        -- nothing chosen
  assert public.fc_exams_save_answer(v_attempt, k.l1, '2', 4000) ->> 'status' = 'saved', 'an answer is saved';
  assert public.fc_exams_save_answer(v_attempt, k.l1, '2', 1000) ->> 'status' = 'saved' and (select time_ms from public.exam_attempt_answers where attempt_id = v_attempt and question_ref = k.l1) = 4000, 'a retry with an older time keeps the larger one';
  assert public.fc_exams_get_my_attempt(v_attempt)::text not like '%Because a.%', 'a saved, unchecked answer still gives nothing away';

  v_check := public.fc_exams_check_answer(v_attempt, k.l1, '1', 5000);
  assert v_check = '{"status": "checked", "answer": 1, "is_correct": true, "correct": 1, "explanation": "Because a.", "transcript": ""}'::jsonb, 'checking grades the question and withholds the group transcript while siblings are unlocked';
  assert public.fc_exams_save_answer(v_attempt, k.l1, '2') ->> 'status' = 'locked', 'a checked answer is locked';
  assert public.fc_exams_check_answer(v_attempt, k.l1, '2') = v_check, 'checking again returns what was recorded';
  v_seen := public.fc_exams_get_my_attempt(v_attempt);
  assert jsonb_array_length(v_seen -> 'answers') = 1 and v_seen -> 'answers' -> 0 ->> 'explanation' = 'Because a.' and (v_seen -> 'answers' -> 0 ->> 'checked')::boolean, 'reloading shows the checked question with its key';
  assert v_seen::text not like '%"correct": 3%', 'and nothing of the question that was not checked';

  assert public.fc_exams_submit_attempt(v_attempt) = jsonb_build_object('attempt_id', v_attempt, 'status', 'submitted'), 'submitting closes the attempt';
  assert public.fc_exams_submit_attempt(v_attempt) ->> 'status' = 'submitted', 'submitting again changes nothing';
  v_result := public.fc_exams_get_my_result(v_attempt);
  assert v_result -> 'result' @> '{"total_score": 2, "max_score": 4, "correct_count": 1, "answered_count": 1, "question_count": 2, "level": null, "duration_ms": 5000}', 'a practice result: points of the section, no level, time spent on the questions';
  assert jsonb_array_length(v_result -> 'questions') = 2 and v_result -> 'questions' -> 1 ->> 'right_answer' = '3' and not (v_result -> 'questions' -> 1 ->> 'answered')::boolean, 'the review lists each question with the right answer';
  assert v_result -> 'transcripts' = '{"g1": "Man: hello."}'::jsonb and jsonb_array_length(v_result -> 'groups') = 1, 'with the transcript and the questions of the section';
  assert public.fc_exams_save_answer(v_attempt, k.l2, '3') ->> 'status' = 'closed' and public.fc_exams_check_answer(v_attempt, k.l2, '3') ->> 'status' = 'closed', 'a closed attempt takes no answer';
  perform t.expect_error(format($q$select public.fc_exams_discard_attempt(%L)$q$, v_attempt), '23514');
  update t.kept set practice = v_attempt;
end $$;

-- 5. Mock (TPK-ATT-01/02, TPK-GRD-01): the whole exam against the server clock, graded once on submit.
do $$
declare
  k t.kept := (select kept from t.kept kept);
  v_seen jsonb; v_attempt uuid; v_result jsonb;
begin
  perform t.kind(k.version, 'test');
  v_seen := public.fc_exams_start_attempt(k.version, 'mock');
  v_attempt := (v_seen -> 'attempt' ->> 'id')::uuid;
  assert jsonb_array_length(v_seen -> 'groups') = 2 and (v_seen -> 'attempt' ->> 'deadline_at')::timestamptz = now() + interval '150 seconds', 'the whole exam; the deadline is the sum of the sections';
  assert (v_seen -> 'groups' -> 1 -> 'questions' -> 0 ->> 'number')::integer = 3, 'questions are numbered through the exam';
  perform t.expect_error(format($q$select public.fc_exams_check_answer(%L, %L, '1')$q$, v_attempt, k.l1), '23514');
  perform t.expect_error(format($q$select public.fc_exams_get_my_result(%L)$q$, v_attempt), '23514');
  perform public.fc_exams_save_answer(v_attempt, k.l1, '2', 1000);
  perform public.fc_exams_save_answer(v_attempt, k.l1, '1', 2000);                -- an answer can change until the end
  perform public.fc_exams_save_answer(v_attempt, k.l2, '3', 1000);
  perform public.fc_exams_save_answer(v_attempt, k.r1, '1', 1000);
  perform public.fc_exams_save_answer(v_attempt, k.r1, null, 1500);               -- and be cleared
  perform public.fc_exams_save_answer(v_attempt, k.r2, '"  SEOUL "', 1000);
  assert public.fc_exams_get_my_attempt(v_attempt)::text not like '%Because%' and not (public.fc_exams_get_my_attempt(v_attempt)::text like '%"correct"%'), 'saved answers of a mock attempt reveal nothing';
  perform public.fc_exams_submit_attempt(v_attempt);
  v_result := public.fc_exams_get_my_result(v_attempt);
  assert v_result -> 'result' @> '{"total_score": 7, "max_score": 10, "correct_count": 3, "answered_count": 3, "question_count": 4, "level": 1, "duration_ms": 0}', 'graded: a typed answer matches without case or spacing; the level comes from the scale';
  assert v_result -> 'result' -> 'sections' = '[{"skill": "listening", "score": 4, "max_score": 4, "correct": 2, "total": 2, "answered": 2, "time_ms": 3000}, {"skill": "reading", "score": 3, "max_score": 6, "correct": 1, "total": 2, "answered": 1, "time_ms": 2500}]'::jsonb, 'with each section';
  assert v_result -> 'questions' -> 3 @> '{"number": 4, "answered": true, "correct": true, "awarded": 3, "explanation": "The capital."}' and v_result -> 'questions' -> 3 -> 'right_answer' = '["Seoul"]'::jsonb, 'and each question with its key';
  perform t.expect_error(format($q$update public.exam_results set total_score = 10 where attempt_id = %L$q$, v_attempt), '23514');   -- TPK-GRD-03
  update t.kept set mock = v_attempt;
end $$;

-- 6. The deadline is the server's: a late save is refused, the attempt expires and is graded on what was saved.
do $$
declare
  k t.kept := (select kept from t.kept kept);
  v_attempt uuid; v_second uuid;
begin
  v_attempt := (public.fc_exams_start_attempt(k.version, 'mock') -> 'attempt' ->> 'id')::uuid;
  assert v_attempt <> k.mock, 'after a closed attempt, a new one starts';
  perform public.fc_exams_save_answer(v_attempt, k.l1, '1');
  update public.exam_attempts set started_at = now() - interval '155 seconds', deadline_at = now() - interval '5 seconds' where id = v_attempt;
  assert public.fc_exams_save_answer(v_attempt, k.l2, '3') ->> 'status' = 'saved', 'a few seconds late still counts (the request was on its way)';
  update public.exam_attempts set started_at = now() - interval '210 seconds', deadline_at = now() - interval '60 seconds' where id = v_attempt;
  assert public.fc_exams_save_answer(v_attempt, k.r1, '2') ->> 'status' = 'expired', 'later than that, the save is refused';
  assert (select status from public.exam_attempts where id = v_attempt) = 'expired' and (select submitted_at from public.exam_attempts where id = v_attempt) = now() - interval '60 seconds', 'the attempt closed at its deadline';
  assert public.fc_exams_get_my_result(v_attempt) -> 'result' @> '{"total_score": 4, "answered_count": 2, "level": 1, "duration_ms": 150000}', 'and was graded on what had been saved';

  -- An attempt nobody touched after its deadline is closed by the next read, never shown as running.
  v_second := (public.fc_exams_start_attempt(k.version, 'mock') -> 'attempt' ->> 'id')::uuid;
  update public.exam_attempts set started_at = now() - interval '1 hour', deadline_at = now() - interval '50 minutes' where id = v_second;
  assert (select status from public.fc_exams_list_my_attempts() where attempt_id = v_second) = 'expired', 'reading the history closes overdue attempts';
  assert public.fc_exams_get_my_result(v_second) -> 'result' @> '{"total_score": 0, "answered_count": 0, "level": 0}', 'with an empty result';
  assert public.fc_exams_submit_attempt(v_second) ->> 'status' = 'expired', 'submitting it afterwards changes nothing';
  update t.kept set late = v_attempt;
end $$;

-- 7. Another learner sees none of it (TPK-ATT-03, TPK-HIS-04).
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_get_my_attempt(%L)$q$, k.mock), '22023');
  perform t.expect_error(format($q$select public.fc_exams_get_my_result(%L)$q$, k.mock), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_answer(%L, %L, '1')$q$, k.mock, k.l1), '22023');
  perform t.expect_error(format($q$select public.fc_exams_submit_attempt(%L)$q$, k.mock), '22023');
  perform t.expect_error(format($q$select public.fc_exams_discard_attempt(%L)$q$, k.mock), '22023');
  perform t.expect_error(format($q$select public.fc_exams_set_mark(%L, %L, true)$q$, k.version, k.l1), '22023');            -- no attempt on this version
  assert (select count(*) from public.fc_exams_list_my_attempts()) = 0 and public.fc_exams_get_my_progress(k.format) = '[]'::jsonb, 'their history is empty';
  assert (select my_attempts from public.fc_exams_list_published_exams(k.format)) = 0, 'the catalogue counts only their own attempts';
  assert (public.fc_exams_get_overview(k.exam) -> 'stats' ->> 'attempts')::integer = 0, 'the overview of an open exam has no figures for them';
end $$;

-- 8. History, progress and the overview of the learner (TPK-HIS-01..03).
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare
  k t.kept := (select kept from t.kept kept);
  v_progress jsonb; v_overview jsonb; v_open uuid;
begin
  assert (select count(*) from public.fc_exams_list_my_attempts()) = 4 and (select max(total) from public.fc_exams_list_my_attempts(p_limit => 1)) = 4, 'the history lists every attempt, paged';
  assert (select count(*) from public.fc_exams_list_my_attempts(k.format, k.exam, 'closed')) = 4 and (select count(*) from public.fc_exams_list_my_attempts(p_state => 'open')) = 0 and (select count(*) from public.fc_exams_list_my_attempts(gen_random_uuid())) = 0, 'filtered by format, exam and state';
  assert (select (mode, skill, total_score, max_score, question_count, level, blueprint_version, is_current_version) from public.fc_exams_list_my_attempts() where attempt_id = k.practice) = ('practice'::text, 'listening'::text, 2, 4, 2, null::integer, 1, true), 'a row tells the mode, the scope and the score';
  v_progress := public.fc_exams_get_my_progress(k.format);
  assert jsonb_array_length(v_progress) = 3 and not exists (select 1 from jsonb_array_elements(v_progress) p where p ->> 'attempt_id' = k.practice::text), 'progress holds the mock results only';
  assert v_progress -> 0 ? 'sections' and v_progress -> 0 ->> 'scale_version' = '1', 'each with its sections and the scale it was graded on';

  perform t.kind(k.version, 'practice');
  v_open := (public.fc_exams_start_attempt(k.version, 'practice', 'reading') -> 'attempt' ->> 'id')::uuid;
  perform t.kind(k.version, 'test');
  perform public.fc_exams_save_answer(v_open, k.r1, '2');
  v_overview := public.fc_exams_get_overview(k.exam);
  assert v_overview -> 'exam' ->> 'title' = 'Mock exam 1' and (v_overview -> 'version' ->> 'open')::boolean and (v_overview -> 'version' ->> 'question_count')::integer = 4, 'the overview shows the open version';
  assert (v_overview -> 'format' ->> 'id')::uuid = k.format and v_overview -> 'version' -> 'features' ->> 'vocabulary_deck_id' = '00000000-0000-4000-8000-0000000000d1', 'with its format and its word list';
  assert v_overview -> 'stats' @> '{"attempts": 5, "closed": 4, "correct": 6, "answered": 6, "questions": 14}', 'figures over the closed attempts';
  assert jsonb_array_length(v_overview -> 'open') = 1 and (v_overview -> 'open' -> 0 ->> 'answered')::integer = 1, 'the running attempt, with what it holds';
  assert (select s -> 'best' from jsonb_array_elements(v_overview -> 'scopes') s where s ->> 'scope' = 'full') = '7' and (select jsonb_array_length(s -> 'trend') from jsonb_array_elements(v_overview -> 'scopes') s where s ->> 'scope' = 'full') = 3, 'scores are compared within a scope: the whole exam';
  assert (select s -> 'best' from jsonb_array_elements(v_overview -> 'scopes') s where s ->> 'scope' = 'listening') = '2', 'and one section';
  assert jsonb_array_length(v_overview -> 'recent') = 3, 'the latest attempts';
  -- L1 was right in three of its four closed attempts; R1 was left out in all three of its attempts.
  assert not (v_overview -> 'review' ? 'best'), 'no "best mastered" question any more (dropped 2026-11-12)';
  assert (v_overview -> 'review' -> 'most_skipped' ->> 'number')::integer = 3 and (v_overview -> 'review' -> 'most_skipped' ->> 'count')::integer = 3 and v_overview -> 'review' -> 'most_skipped' ->> 'attempt_id' is not null, 'the question left out most, with an attempt to review it in';
  assert v_overview -> 'review' -> 'hardest' = 'null'::jsonb, 'no question was answered wrong';
  assert (select my_attempts from public.fc_exams_list_published_exams(k.format)) = 5 and (select my_best_score from public.fc_exams_list_published_exams(k.format)) = 7 and (select my_open_attempts from public.fc_exams_list_published_exams(k.format)) = 1, 'the catalogue shows the learner''s own trace';

  -- TPK-PRC-04: a running attempt can be dropped.
  perform public.fc_exams_discard_attempt(v_open);
  assert not exists (select 1 from public.exam_attempts where id = v_open) and not exists (select 1 from public.exam_attempt_answers where attempt_id = v_open), 'dropping removes the attempt and its answers';
end $$;

-- 9. Marks (TPK-MRK-01).
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform public.fc_exams_set_mark(k.version, k.r2, true, '  check the spelling  ');
  perform public.fc_exams_set_mark(k.version, k.l1, false, 'easy');
  perform t.expect_error(format($q$select public.fc_exams_set_mark(%L, 'q99', true)$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_set_mark(%L, %L, true, repeat('x', 1001))$q$, k.version, k.l2), '23514');
  assert (select count(*) from public.fc_exams_list_my_marks(k.exam)) = 2, 'two marks';
  assert (select (number, skill, prompt, bookmarked, note) from public.fc_exams_list_my_marks(k.exam) where question_ref = k.r2) = (4, 'reading'::text, 'R2?'::text, true, 'check the spelling'::text), 'a mark shows its question';
  assert (select review_attempt_id from public.fc_exams_list_my_marks(k.exam) where question_ref = k.r2) is not null, 'and an attempt to review it in';
  assert public.fc_exams_get_overview(k.exam) -> 'marks' = '{"bookmarks": 1, "notes": 2}'::jsonb, 'the overview counts them';
  assert public.fc_exams_get_my_result(k.mock) -> 'marks' @> format('[{"ref": "%s", "bookmarked": true, "note": "check the spelling"}]', k.r2)::jsonb, 'the review carries them';
  perform public.fc_exams_set_mark(k.version, k.l1, false, ' ');
  assert (select count(*) from public.fc_exams_list_my_marks(k.exam)) = 1, 'a mark with no bookmark and no note is removed';
end $$;

-- 10. Unpublishing closes the exam for new attempts only (TPK-EXM-02, TPK-HIS-01).
do $$
declare
  k t.kept := (select kept from t.kept kept);
  v_running uuid;
begin
  perform t.kind(k.version, 'practice');
  v_running := (public.fc_exams_start_attempt(k.version, 'practice', 'reading') -> 'attempt' ->> 'id')::uuid;
  perform t.kind(k.version, 'test');
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
  perform public.fc_exams_unpublish_exam(k.exam);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'mock')$q$, k.version), '23514');
  assert (public.fc_exams_start_attempt(k.version, 'practice', 'reading') -> 'attempt' ->> 'id')::uuid = v_running, 'the running attempt is still returned, of a mode the exam no longer takes (TPK-KIND-05)';
  assert public.fc_exams_check_answer(v_running, k.r2, '"seoul"') ->> 'is_correct' = 'true' and public.fc_exams_submit_attempt(v_running) ->> 'status' = 'submitted', 'and can be finished';
  assert (select count(*) from public.fc_exams_list_formats()) = 0 and (select count(*) from public.fc_exams_list_published_exams(k.format)) = 0, 'the exam leaves the catalogue';
  assert (select count(*) from public.fc_exams_list_my_attempts()) = 5 and not (public.fc_exams_get_overview(k.exam) -> 'version' ->> 'open')::boolean, 'the history and the overview stay for who attempted it';
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
  assert public.fc_exams_get_overview(k.exam) is null, 'for anyone else the closed exam does not exist';
end $$;

-- 10b. The admin's report: totals per version and per question, no learner named (WBS 9.6, ADM-PRV-01).
do $$
declare
  k t.kept := (select kept from t.kept kept);
  v_report jsonb;
begin
  perform t.expect_error(format($q$select public.fc_exams_get_exam_report(%L)$q$, k.exam), '42501');                         -- a learner
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
  v_report := public.fc_exams_get_exam_report(k.exam);
  assert jsonb_array_length(v_report) = 1 and (v_report -> 0 ->> 'version_id')::uuid = k.version and v_report -> 0 ->> 'unpublished_at' is not null, 'one row per version, the closed one included';
  -- Five closed attempts: two practice (listening, reading) and three mock scored 7, 4 and 0.
  assert v_report -> 0 @> '{"attempts": 5, "finished": 5, "mock_finished": 3, "practice_finished": 2, "average_score": 3.7, "best_score": 7}', 'attempts, closed ones, and the score of the mock ones';
  assert v_report -> 0 -> 'questions' -> k.l1 = '{"answered": 3, "correct": 3}'::jsonb and v_report -> 0 -> 'questions' -> k.r1 = '{"answered": 0, "correct": 0}'::jsonb
    and v_report -> 0 -> 'questions' -> k.r2 = '{"answered": 2, "correct": 2}'::jsonb, 'per question, over every closed attempt that covered it';
  assert v_report::text not like '%00000000-0000-4000-8000-0000000000a3%', 'no learner is named';
  assert public.fc_exams_get_exam_report(gen_random_uuid()) = '[]'::jsonb, 'an unknown exam has an empty report';
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
end $$;

-- 11. The question index of a version, and the files learners still review (both tightened from the two 9.4 drafts).
reset role;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert (select array_agg(ref || ':' || number || ':' || skill || ':' || group_ref order by number) from public.exam_version_index where version_id = k.version)
    = array['q1:1:listening:g1', 'q2:2:listening:g1', 'q3:3:reading:g2', 'q4:4:reading:g2'], 'one row per question, in exam order, written with the version';
  perform t.expect_error(format($q$update public.exam_version_index set points = 9 where version_id = %L$q$, k.version), '23514');
  -- Two checks kept from the draft of 20261111070000: a question ref is q<number>, and a deadline comes after the start.
  perform t.expect_error(format($q$insert into public.exam_attempt_answers (attempt_id, question_ref, answer) values (%L, 'x1', '1')$q$, k.mock), '23514');
  perform t.expect_error(format($q$update public.exam_attempts set deadline_at = started_at where id = %L$q$, k.mock), '23514');
  -- TPK-QST-03 on the table itself: a question a version holds cannot be deleted by any path, the group's cascade included.
  perform t.expect_error($q$delete from public.questions where prompt = 'L1?'$q$, '23503');
  -- The exam is closed (section 10) but learners took it: its audio stays, through the media function and on the table.
  perform t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1')$q$, '23514');
  perform t.expect_error($q$update public.media_assets set status = 'draft', published_at = null where id = '00000000-0000-4000-8000-0000000000c1'$q$, '23514');
end $$;

-- 12. The attempts go with the account, and only then; the exam version stays.
delete from auth.users where id = '00000000-0000-4000-8000-0000000000a3';
do $$ begin
  assert not exists (select 1 from public.exam_attempts) and not exists (select 1 from public.exam_results) and not exists (select 1 from public.exam_question_marks), 'deleting the account removes its attempts, results and marks';
  assert (select count(*) from public.exam_versions) = 1, 'the version is untouched';
  -- A closed version nobody attempted any more lets its files go.
  perform public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1');
  assert (select status from public.media_assets where id = '00000000-0000-4000-8000-0000000000c1') = 'draft', 'the file of a closed, unattempted version can be unpublished';
end $$;

rollback;
select 'exam-attempts: ok' as result;
