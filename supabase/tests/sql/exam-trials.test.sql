-- Trial attempts of staff in the admin site (TPK-TRY-01..04) and the removal of feature.exam, run by scripts/test-db.sh.
--   ...a1 admin  ...a2 editor  ...a3 learner
--   Exam A: listening L1 (mcq 2 points, right 1), reading R1 (fill 3 points, "Seoul"); blueprint listening 1 question / 2 points,
--   reading 1 / 3. Exam B: a draft with one reading question of its own, never published.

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

create table t.kept (listening uuid, exam uuid, exam_b uuid, l1 uuid, r1 uuid, b1 uuid, format uuid, draft_trial uuid, draft_version uuid, live uuid, live_trial uuid, real_attempt uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor');
insert into public.content_sources (id, name, license, license_note) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored', null);
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1.mp3', 'audio', 'audio/mpeg', 1000, 'clip.mp3', 'published', now());

-- 0. The switch is gone.
do $$ begin
  assert not exists (select 1 from public.app_settings where key = 'feature.exam'), 'feature.exam is removed';
end $$;

-- The admin has exam A and exam B (written by the fixture).
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_format uuid := t.topik_i();
  v_blueprint uuid := t.test_frame(
    '[{"skill":"listening","question_count":1,"duration_seconds":60,"max_score":2},{"skill":"reading","question_count":1,"duration_seconds":90,"max_score":3}]',
    '[{"level":0,"min_total":0},{"level":1,"min_total":2},{"level":2,"min_total":5}]');
  v_listening uuid; v_exam uuid; v_exam_b uuid;
begin
  v_exam := t.test_exam('trial-a', 'Exam A', v_blueprint, $j$[
    {"skill":"listening","body":"Listen.","media_id":"00000000-0000-4000-8000-0000000000c1","transcript":"Man: hello.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"L1?","points":2,"options":["a","b"],"correct":1,"explanation":"Because a."}]},
    {"skill":"reading","body":"A text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"fill","prompt":"R1?","points":3,"correct":["Seoul"],"explanation":"The capital."}]}]$j$);
  v_exam_b := t.test_exam('trial-b', 'Exam B', v_blueprint, $j$[
    {"skill":"reading","body":"Another text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"B1?","points":3,"options":["x","y"],"correct":2}]}]$j$);
  v_listening := t.group_at(v_exam, 1);
  update t.kept set l1 = t.question_at(v_exam, 1), r1 = t.question_at(v_exam, 2), b1 = t.question_at(v_exam_b, 1);
  update t.kept set exam = v_exam, exam_b = v_exam_b, format = v_format, listening = v_listening;
end $$;

-- 1. Only staff start or list trials.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_start_trial(%L, 'mock')$q$, k.exam), '42501');
  perform t.expect_error(format($q$select * from public.fc_exams_list_trials(%L)$q$, k.exam), '42501');
end $$;

-- 2. The editor tries the draft (its questions are not approved: a test of what is being written).
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$
declare
  k t.kept := (select kept from t.kept kept);
  p jsonb;
begin
  perform t.expect_error(format($q$select public.fc_exams_start_trial(%L, 'mock', 'reading')$q$, k.exam), '22023');
  perform t.expect_error(format($q$select public.fc_exams_start_trial(%L, 'practice', 'writing')$q$, k.exam), '22023');
  perform t.expect_error($q$select public.fc_exams_start_trial(gen_random_uuid(), 'mock')$q$, '22023');
  p := public.fc_exams_start_trial(k.exam, 'mock');
  assert (p -> 'attempt' ->> 'trial')::boolean, 'the attempt says it is a trial';
  assert p::text !~ '"(correct|right_answer|explanation|transcript|keys)"', 'a running mock trial carries no key, like a learner''s';
  assert jsonb_array_length(p -> 'groups') = 2 and p -> 'attempt' ->> 'deadline_at' is not null, 'the whole draft, on the clock';
  assert public.fc_exams_start_trial(k.exam, 'mock') -> 'attempt' ->> 'id' = p -> 'attempt' ->> 'id', 'starting again returns the running trial';
  update t.kept set draft_trial = (p -> 'attempt' ->> 'id')::uuid, draft_version = (p -> 'attempt' ->> 'version_id')::uuid;
  -- Taking it goes through the learner RPCs.
  assert public.fc_exams_save_answer((p -> 'attempt' ->> 'id')::uuid, 'q1', '1', 1000) ->> 'status' = 'saved', 'answers save';
  assert public.fc_exams_save_answer((p -> 'attempt' ->> 'id')::uuid, 'q2', '" seoul "', 1000) ->> 'status' = 'saved', 'answers save';
  assert public.fc_exams_submit_attempt((p -> 'attempt' ->> 'id')::uuid) ->> 'status' = 'submitted', 'and it is submitted';
  p := public.fc_exams_get_my_result((select draft_trial from t.kept));
  assert (p -> 'result' ->> 'total_score')::integer = 5 and (p -> 'result' ->> 'level')::integer = 2, 'graded with the blueprint''s scale';
  assert (p -> 'attempt' ->> 'trial')::boolean and p -> 'transcripts' ->> 'g1' = 'Man: hello.', 'the result is a trial, with the draft''s transcript';
  -- Another trial of the unchanged draft reuses its snapshot.
  p := public.fc_exams_start_trial(k.exam, 'mock');
  assert p -> 'attempt' ->> 'version_id' = (select draft_version::text from t.kept), 'an unchanged draft reuses its trial version';
  -- TPK-KIND-04: the draft is a test, so its trial is a mock; made a practice exam (a draft may change its kind), it is tried as practice,
  -- on a new snapshot since the kind is part of it.
  perform t.expect_error(format($q$select public.fc_exams_start_trial(%L, 'practice', 'listening')$q$, k.exam), '23514');
  perform t.kind(k.exam, 'practice');
  p := public.fc_exams_start_trial(k.exam, 'practice', 'listening');
  assert p -> 'attempt' ->> 'version_id' <> (select draft_version::text from t.kept)
    and p -> 'exam' ->> 'kind' = 'practice', 'a practice trial on a new snapshot, which carries the kind';
  perform t.expect_error(format($q$select public.fc_exams_start_trial(%L, 'mock')$q$, k.exam), '23514');
  assert public.fc_exams_check_answer((p -> 'attempt' ->> 'id')::uuid, 'q1', '2', 500) ->> 'transcript' = 'Man: hello.', 'practice checks a question with its transcript';
  perform t.kind(k.exam, 'test');
end $$;

reset role;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert (select trial and unpublished_at is not null and version = 1 from public.exam_versions where id = k.draft_version), 'the trial version is closed from the start and carries the next number';
  assert (select status from public.exams where id = k.exam) = 'draft', 'trying does not publish';
  perform t.expect_error(format($q$update public.exam_versions set snapshot = '{}' where id = %L$q$, k.draft_version), '23514');
  perform t.expect_error(format($q$insert into public.exam_attempts (user_id, version_id, mode, deadline_at) values ('00000000-0000-4000-8000-0000000000a3', %L, 'mock', now() + interval '1 hour')$q$, k.draft_version), '23514');
end $$;
set local role authenticated;

-- 3. Learners see nothing of a draft that was tried; a changed draft gets a new snapshot.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert (select count(*) from public.fc_exams_list_formats()) = 0, 'no format is open';
  assert public.fc_exams_get_overview(k.exam) is null, 'the exam does not exist for a learner';
  perform t.expect_error(format($q$select public.fc_exams_start_attempt(%L, 'mock')$q$, k.draft_version), '23514');
  perform t.expect_error(format($q$select public.fc_exams_get_my_attempt(%L)$q$, k.draft_trial), '22023');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform public.fc_exams_save_question(k.exam, k.listening, k.l1, '{"type":"mcq","prompt":"L1, reworded?","points":2,"options":[{"body":"a"},{"body":"b"}],"correct":1,"explanation":"Because a."}');
  assert public.fc_exams_start_trial(k.exam, 'mock') -> 'attempt' ->> 'version_id' <> k.draft_version::text, 'a changed draft is snapshotted again';
  assert (select count(*) from public.fc_exams_list_trials(k.exam)) = 4 and (select bool_and(on_draft) from public.fc_exams_list_trials(k.exam)), 'the editor lists their four trials, all on the draft';
  assert (select count(*) filter (where status = 'submitted') from public.fc_exams_list_trials(k.exam)) = 1, 'with how each ended';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert (select count(*) from public.fc_exams_list_trials(k.exam)) = 0, 'trials are the caller''s own';
end $$;

-- 4. Publishing: trial versions take no number, the builder lists real versions only.
do $$
declare
  k t.kept := (select kept from t.kept kept);
begin
  update t.kept set live = public.fc_exams_publish_exam(k.exam);
  assert jsonb_array_length(public.fc_exams_get_exam(k.exam) -> 'versions') = 1, 'the builder lists the published version only';
  assert (public.fc_exams_get_exam(k.exam) -> 'versions' -> 0 ->> 'version')::integer = 1, 'the first publication is version 1';
  assert (select version_count from public.fc_exams_list_exams() where id = k.exam) = 1, 'and counts it alone';
end $$;

-- 5. A published exam is tried on its live version; the trial stays out of what learners and the report see.
do $$
declare
  k t.kept := (select kept from t.kept kept);
  p jsonb;
begin
  -- This published exam is tried and taken as practice: its kind is switched directly, as an exam made before the split could be.
  perform t.kind(k.exam, 'practice');
  p := public.fc_exams_start_trial(k.exam, 'practice', 'reading');
  assert p -> 'attempt' ->> 'version_id' = k.live::text and (p -> 'attempt' ->> 'trial')::boolean, 'a published exam is tried on its live version';
  update t.kept set live_trial = (p -> 'attempt' ->> 'id')::uuid;
  perform public.fc_exams_check_answer((p -> 'attempt' ->> 'id')::uuid, 'q2', '"Busan"', 500);
  perform public.fc_exams_submit_attempt((p -> 'attempt' ->> 'id')::uuid);
  -- The same admin may take the exam for real from the learner site, beside a running trial.
  perform public.fc_exams_start_trial(k.exam, 'practice', 'listening');
  p := public.fc_exams_start_attempt(k.live, 'practice', 'listening');
  assert not (p -> 'attempt' ->> 'trial')::boolean, 'a learner-site attempt is not a trial';
  update t.kept set real_attempt = (p -> 'attempt' ->> 'id')::uuid;
  assert (select count(*) from public.fc_exams_list_my_attempts()) = 1, 'the learner history holds the real attempt only';
  assert (select my_attempts from public.fc_exams_list_published_exams(k.format)) = 1, 'the catalogue counts the real attempt only';
  assert (public.fc_exams_get_overview(k.exam) -> 'stats' ->> 'attempts')::integer = 1, 'the overview counts the real attempt only';
  assert jsonb_array_length(public.fc_exams_get_overview(k.exam) -> 'scopes') = 0, 'no trial result in the scores';
  assert (public.fc_exams_get_exam_report(k.exam) -> 0 ->> 'attempts')::integer = 1 and jsonb_array_length(public.fc_exams_get_exam_report(k.exam)) = 1, 'the report counts the real attempt only, on real versions';
  assert (select count(*) from public.fc_exams_list_trials(k.exam)) = 2 and (select count(*) filter (where not on_draft) from public.fc_exams_list_trials(k.exam)) = 2, 'the admin lists their trials on version 1';
end $$;

-- 6. Media: a file that only trials use can be unpublished; a real attempt's version keeps it.
reset role;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_check_media_in_use('00000000-0000-4000-8000-0000000000c1'), 'the live version keeps its audio';
  update public.exam_versions set unpublished_at = now() where id = k.live;
  assert public.fc_exams_check_media_in_use('00000000-0000-4000-8000-0000000000c1'), 'a real attempt keeps the audio of a closed version';
  delete from public.exam_attempts where id = k.real_attempt;
  assert not public.fc_exams_check_media_in_use('00000000-0000-4000-8000-0000000000c1'), 'trials alone keep no file';
end $$;
set local role authenticated;

-- 7. Deleting what only trials hold takes the trials with it; real versions still protect their questions.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  k t.kept := (select kept from t.kept kept);
  p jsonb;
begin
  p := public.fc_exams_start_trial(k.exam_b, 'mock');
  perform public.fc_exams_save_answer((p -> 'attempt' ->> 'id')::uuid, 'q1', '2', 100);
  perform public.fc_exams_set_mark((p -> 'attempt' ->> 'version_id')::uuid, 'q1', true, 'check the wording');
  perform t.expect_error(format($q$select public.fc_exams_delete_question(%L, %L)$q$, k.exam, k.l1), '23514');
  perform public.fc_exams_delete_group(k.exam_b, t.group_at(k.exam_b, 1));
  assert (select count(*) from public.fc_exams_list_trials(k.exam_b)) = 0, 'with its trials';
  perform t.expect_error(format($q$select public.fc_exams_delete_exam(%L)$q$, k.exam), '23514');
  perform public.fc_exams_delete_exam(k.exam_b);
end $$;

reset role;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert not exists (select 1 from public.questions where id = k.b1), 'a question only trials held is deleted';
  assert not exists (select 1 from public.exams where id = k.exam_b), 'a never-published exam that was tried is deleted';
  assert not exists (select 1 from public.exam_versions v where v.exam_id = k.exam_b), 'its trial versions are gone';
  assert not exists (select 1 from public.exam_question_marks m where m.note = 'check the wording'), 'and the marks on them';
  perform t.expect_error(format($q$delete from public.exam_versions where id = %L$q$, k.live), '23514');
  perform t.expect_error(format($q$delete from public.exam_version_keys where version_id = %L$q$, k.live), '23514');
  perform t.expect_error(format($q$delete from public.exam_version_index where version_id = %L$q$, k.live), '23514');
  perform t.expect_error(format($q$delete from public.exam_version_transcripts where version_id = %L$q$, k.live), '23514');
end $$;

rollback;
select 'exam-trials: ok' as result;
