-- AI exam coach access and quota, and the TOPIK II writing studio (WBS-EXM-P3-03, WBS-EXM-P3-05, migration
-- 20261216180000_create_exam_coach_and_writing_studio), run by scripts/test-db.sh.
--   ...a1 admin  ...a3 learner  ...a4 another learner  ...a5 class teacher  ...a6 teacher of no class of the learner
--   The exam: listening q1, q2 (one audio group); reading q3, q4 (as in exam-mistake-vault-and-targets.test.sql).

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

create table t.kept (exam uuid, version uuid, format uuid, prompt uuid, draft_prompt uuid, class uuid, assignment uuid, submission uuid, draft uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000a4', 'other@example.test'),
  ('00000000-0000-4000-8000-0000000000a5', 'teacher@example.test'),
  ('00000000-0000-4000-8000-0000000000a6', 'stranger@example.test');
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
  v_exam := t.test_exam('coach-1', 'Coach exam 1', v_blueprint, $j$[
    {"skill":"listening","body":"Listen and choose.","media_id":"00000000-0000-4000-8000-0000000000c1","transcript":"Man: hello.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"L1?","points":2,"options":["a","b"],"correct":1,"explanation":"Because a."},
      {"type":"mcq","prompt":"L2?","points":2,"options":["a","b","c"],"correct":3}]},
    {"skill":"reading","body":"A short text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"R1?","points":3,"options":["x","y"],"correct":2},
      {"type":"fill","prompt":"R2?","points":3,"correct":["Seoul"]}]}]$j$);
  update t.kept set exam = v_exam, version = public.fc_exams_publish_exam(v_exam), format = v_format;
end $$;
reset role;

-- Attempts written straight in: ...d1 the learner's practice attempt (q1 checked, q2 saved only), ...d2 the learner's
-- submitted attempt, ...d3 another learner's submitted attempt.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, submitted_at) values
    ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a3', k.version, 'practice', 'listening', 'in_progress', now() - interval '1 hour', null),
    ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000a3', k.version, 'practice', 'reading', 'submitted', now() - interval '2 hours', now() - interval '1 hour'),
    ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000a4', k.version, 'practice', 'reading', 'submitted', now() - interval '2 hours', now() - interval '1 hour');
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at) values
    ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000a3', k.version, 'mock', null, 'submitted', now() - interval '3 hours', now() - interval '2 hours', now() - interval '150 minutes'),
    ('00000000-0000-4000-8000-0000000000d5', '00000000-0000-4000-8000-0000000000a3', k.version, 'mock', null, 'in_progress', now() - interval '10 minutes', now() + interval '50 minutes', null);
  insert into public.exam_attempt_answers (attempt_id, question_ref, answer, checked_at, is_correct, user_id) values
    ('00000000-0000-4000-8000-0000000000d1', 'q1', '2', now(), false, '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d1', 'q2', '1', null, null, '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d2', 'q3', '1', null, null, '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d4', 'q4', '" seoul "', null, null, '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d5', 'q1', '2', now(), false, '00000000-0000-4000-8000-0000000000a3');
  insert into public.exam_writing_prompts (id, format_id, task_number, title, prompt, min_chars, max_chars, published) values
    ('00000000-0000-4000-8000-0000000000f1', k.format, 53, 'Chart', 'Describe the chart.', 200, 300, true),
    ('00000000-0000-4000-8000-0000000000f2', k.format, 54, 'Essay', 'Not yet.', 600, 700, false);
  update t.kept set prompt = '00000000-0000-4000-8000-0000000000f1', draft_prompt = '00000000-0000-4000-8000-0000000000f2',
    class = gen_random_uuid(), assignment = gen_random_uuid();
  k := (select kept from t.kept kept);
  insert into public.classes (id, owner_user_id, name, join_code) values (k.class, '00000000-0000-4000-8000-0000000000a5', 'Lớp viết', 'WRTNG234');
  insert into public.class_members (class_id, user_id, role) values
    (k.class, '00000000-0000-4000-8000-0000000000a5', 'teacher'),
    (k.class, '00000000-0000-4000-8000-0000000000a3', 'student');
  insert into public.class_assignments (id, class_id, version_id, mode, max_attempts, grading_policy, created_by)
    values (k.assignment, k.class, k.version, 'practice', null, 'highest', '00000000-0000-4000-8000-0000000000a5');
  insert into public.exam_coach_usage (user_id, feature, created_at) values
    ('00000000-0000-4000-8000-0000000000a3', 'coach', now() - interval '1 day'),
    ('00000000-0000-4000-8000-0000000000a3', 'coach', now() - interval '8 days'),
    ('00000000-0000-4000-8000-0000000000a3', 'writing', now() - interval '2 days'),
    ('00000000-0000-4000-8000-0000000000a4', 'coach', now());
end $$;

-- 1. Clients cannot read or write the tables directly; the service role reads and writes the cache and the usage.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
begin
  perform t.expect_error($q$select count(*) from public.exam_coach_cache$q$, '42501');
  perform t.expect_error($q$select count(*) from public.exam_coach_usage$q$, '42501');
  perform t.expect_error($q$select count(*) from public.exam_writing_prompts$q$, '42501');
  perform t.expect_error($q$select count(*) from public.exam_writing_submissions$q$, '42501');
  perform t.expect_error($q$insert into public.exam_coach_usage (user_id, feature) values ('00000000-0000-4000-8000-0000000000a3', 'coach')$q$, '42501');
end $$;
reset role;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert has_table_privilege('service_role', 'public.exam_coach_cache', 'SELECT') and has_table_privilege('service_role', 'public.exam_coach_cache', 'INSERT'), 'the service role reads and writes the cache';
  assert has_table_privilege('service_role', 'public.exam_coach_usage', 'INSERT') and not has_table_privilege('service_role', 'public.exam_coach_cache', 'DELETE'), 'the service role records usage and never deletes the cache';
  assert has_column_privilege('service_role', 'public.exam_writing_submissions', 'ai_rubric', 'UPDATE') and not has_column_privilege('service_role', 'public.exam_writing_submissions', 'teacher_score', 'UPDATE'), 'the service role writes only the AI rubric';
  insert into public.exam_coach_cache (version_id, question_ref, answer_fingerprint, locale, payload)
    values (k.version, 'q1', '2', 'vi', '{"whyWrong":"w","keyClue":"c","studyTip":"t","vocabulary":[]}');
  perform t.expect_error(format($q$insert into public.exam_coach_cache (version_id, question_ref, answer_fingerprint, locale, payload) values (%L, 'q1', '3', 'fr', '{}')$q$, k.version), '23514');
  perform t.expect_error(format($q$insert into public.exam_coach_cache (version_id, question_ref, answer_fingerprint, locale, payload) values (%L, 'q1', '2', 'vi', '{}')$q$, k.version), '23505');
end $$;

-- 2. The weekly quota counts the last 7 days of the signed-in learner only.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare v_quota jsonb := public.fc_exams_get_coach_quota();
begin
  assert v_quota @> '{"isPremium": false, "coachWeeklyLimit": 3, "writingWeeklyLimit": 1, "coachUsed": 1, "writingUsed": 1, "coachRemaining": 2, "writingRemaining": 0}', format('the quota of the learner: %s', v_quota);
end $$;
reset role;
insert into public.premium_entitlements (user_id, is_lifetime) values ('00000000-0000-4000-8000-0000000000a4', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare v_quota jsonb := public.fc_exams_get_coach_quota();
begin
  assert v_quota @> '{"isPremium": true, "coachUsed": 1}' and v_quota -> 'coachRemaining' = 'null'::jsonb, format('a premium learner has no limit: %s', v_quota);
end $$;

-- 3. Coach access: only the owner, only a checked question or a closed attempt, never an unchecked one.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare v jsonb;
begin
  v := public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d1', 'q1');
  assert v @> '{"allowed": true, "questionRef": "q1", "skill": "listening", "rightAnswer": 1, "explanation": "Because a.", "userAnswer": 2}', format('a checked question opens the coach: %s', v);
  assert v -> 'transcript' = 'null'::jsonb and v -> 'question' ->> 'prompt' = 'L1?' and v -> 'isCorrect' = 'false'::jsonb, format('the transcript stays null until the whole group is checked; the question and the verdict come along: %s', v);
  v := public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d1', 'q2');
  assert v = '{"allowed": false, "reason": "not_revealed"}'::jsonb and v::text not like '%"rightAnswer"%', format('an unchecked question gives nothing away: %s', v);
  v := public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d2', 'q3');
  assert v @> '{"allowed": true, "rightAnswer": 2, "userAnswer": 1}', format('a submitted attempt opens every question: %s', v);
  assert v -> 'isCorrect' = 'false'::jsonb, format('a wrong answer: %s', v);
  perform t.expect_error($q$select public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d2', 'q1')$q$, '22023');
  perform t.expect_error($q$select public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d1', 'q3')$q$, '22023');
  v := public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d4', 'q1');
  assert v @> '{"allowed": true, "transcript": "Man: hello.", "isCorrect": false}' and v -> 'userAnswer' = 'null'::jsonb, format('after submitting a mock, the transcript and an unanswered question: %s', v);
  v := public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d4', 'q4');
  assert v @> '{"allowed": true, "isCorrect": true, "transcript": ""}', format('a right fill answer: %s', v);
  perform t.expect_error($q$select public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d3', 'q3')$q$, '22023');
  begin
    perform public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d5', 'q1');
    raise exception 'an unfinished mock opened the coach';
  exception when sqlstate '22023' then
    assert sqlerrm = 'attempt_in_progress', format('an unfinished mock is refused even with a question marked checked: %s', sqlerrm);
  end;
  perform t.expect_error($q$select public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d2', 'q9')$q$, '22023');
end $$;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  perform t.expect_error($q$select public.fc_exams_check_coach_access('00000000-0000-4000-8000-0000000000d2', 'q3')$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_get_coach_quota()$q$, '42501');
end $$;

-- 3b. Reserving a weekly use: only the service role; atomic against the limit; a release gives the use back; premium has no limit.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
begin
  perform t.expect_error($q$select public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach', 'x')$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_release_coach_usage(gen_random_uuid())$q$, '42501');
end $$;
reset role;
set local role service_role;
do $$
declare v jsonb; v_first uuid; v_second uuid;
begin
  perform t.expect_error($q$select public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach_explain', 'x')$q$, '22023');
  perform t.expect_error($q$select public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach', repeat('x', 129))$q$, '22023');
  v := public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach', 'd1:q1');
  assert v @> '{"allowed": true, "duplicate": false, "used": 2, "remaining": 1, "limit": 3, "isPremium": false}' and v ->> 'usageId' is not null, format('the second use of the week: %s', v);
  assert (v ->> 'used')::int + (v ->> 'remaining')::int = (v ->> 'limit')::int, format('used and remaining come from the same count: %s', v);
  v_first := (v ->> 'usageId')::uuid;
  v := public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach', 'd1:q1');
  assert v = '{"allowed": false, "duplicate": true, "usageId": null, "used": 2, "remaining": 1, "limit": 3, "isPremium": false}'::jsonb, format('the same reference again within 60 seconds is a duplicate and spends nothing: %s', v);
  v := public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach', 'd1:q2');
  assert v @> '{"allowed": true, "used": 3, "remaining": 0}', format('the third and last use: %s', v);
  v_second := (v ->> 'usageId')::uuid;
  v := public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach', 'd1:q3');
  assert v = '{"allowed": false, "duplicate": false, "usageId": null, "used": 3, "remaining": 0, "limit": 3, "isPremium": false}'::jsonb, format('the fourth is refused: %s', v);
  assert public.fc_exams_release_coach_usage(v_second), 'the failed use is given back';
  assert not public.fc_exams_release_coach_usage(v_second), 'a release happens once';
  v := public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'coach', 'd1:q3');
  assert v @> '{"allowed": true, "remaining": 0}', format('the released use can be taken again: %s', v);
  v := public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a3', 'writing', 's1');
  assert v @> '{"allowed": false, "limit": 1}', format('the writing use of the week is spent: %s', v);
  v := public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a4', 'writing', 's2');
  assert v @> '{"allowed": true, "isPremium": true, "used": 1, "limit": 1}' and v -> 'remaining' = 'null'::jsonb, format('premium has no limit: %s', v);
  assert v_first is not null;
end $$;
reset role;
do $$
begin
  assert (select count(*) from public.exam_coach_usage u where u.user_id = '00000000-0000-4000-8000-0000000000a3' and u.feature = 'coach' and u.created_at > now() - interval '7 days') = 3,
    'three coach uses this week: a refusal records nothing and a release removes its row';
  assert (select count(*) from public.exam_coach_usage u where u.ref_id = 'd1:q2') = 0, 'the released row is gone';
  assert (select count(*) from public.exam_coach_usage u where u.ref_id = 'd1:q1') = 1, 'the duplicate added no row';
  update public.exam_coach_usage u set created_at = now() - interval '61 seconds' where u.ref_id = 's2';
  assert public.fc_exams_reserve_coach_usage('00000000-0000-4000-8000-0000000000a4', 'writing', 's2') @> '{"allowed": true, "duplicate": false, "used": 2}',
    'the same reference after 60 seconds is a new use';
  delete from public.exam_coach_usage u where u.ref_id is not null;
end $$;
set local role authenticated;

-- 4. Writing prompts: only the published ones, optionally of one format.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  v := public.fc_exams_list_writing_prompts();
  assert jsonb_array_length(v) = 1 and v -> 0 @> jsonb_build_object('id', k.prompt, 'taskNumber', 53, 'minChars', 200, 'maxChars', 300), format('the published prompt: %s', v);
  assert jsonb_array_length(public.fc_exams_list_writing_prompts(k.format)) = 1, 'the prompt of the format';
  assert public.fc_exams_list_writing_prompts(gen_random_uuid()) = '[]'::jsonb, 'no prompt of another format';
end $$;

-- 5. A learner saves a draft, edits it, then submits; the server counts the characters and refuses bad input.
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb; v_id uuid;
begin
  v := public.fc_exams_save_writing_submission(jsonb_build_object('prompt_id', k.prompt, 'body', E'가 나\r\n다', 'assignment_id', k.assignment));
  v_id := (v ->> 'id')::uuid;
  assert v @> '{"status": "draft", "charCount": 4}' and v ->> 'body' = E'가 나\n다' and v ->> 'submittedAt' is null, format('a draft with its count: %s', v);
  v := public.fc_exams_save_writing_submission(jsonb_build_object('id', v_id, 'prompt_id', k.prompt, 'body', '저는 학생이다.', 'char_count', 9));
  assert v @> '{"charCount": 9}', format('the square count of the sheet is kept: %s', v);
  v := public.fc_exams_save_writing_submission(jsonb_build_object('id', v_id, 'prompt_id', k.prompt, 'body', '가', 'char_count', 900));
  assert v @> '{"charCount": 1}', format('a count that cannot fit the body is ignored: %s', v);
  v := public.fc_exams_save_writing_submission(jsonb_build_object('id', v_id, 'prompt_id', k.prompt, 'body', '가', 'char_count', 'many'));
  assert v @> '{"charCount": 1}', format('a count that is not a number is ignored: %s', v);
  v := public.fc_exams_save_writing_submission(jsonb_build_object('id', v_id, 'prompt_id', k.prompt, 'body', '저는 학생이다.', 'assignment_id', k.assignment, 'submit', true));
  assert (v ->> 'id')::uuid = v_id and v @> '{"status": "submitted", "charCount": 8}' and v ->> 'submittedAt' is not null, format('the same row is submitted: %s', v);
  update t.kept set submission = v_id;
  perform t.expect_error(format($q$select public.fc_exams_save_writing_submission(jsonb_build_object('id', %L, 'prompt_id', %L, 'body', 'again'))$q$, v_id, k.prompt), '55000');
  perform t.expect_error(format($q$select public.fc_exams_save_writing_submission(jsonb_build_object('prompt_id', %L, 'body', repeat('가', 2001)))$q$, k.prompt), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_writing_submission(jsonb_build_object('prompt_id', %L, 'body', 'x'))$q$, k.draft_prompt), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_writing_submission(jsonb_build_object('prompt_id', %L, 'body', ' ', 'submit', true))$q$, k.prompt), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_writing_submission(jsonb_build_object('prompt_id', %L, 'body', 'x', 'assignment_id', gen_random_uuid()))$q$, k.prompt), '22023');
  perform t.expect_error($q$select public.fc_exams_save_writing_submission('[]')$q$, '22023');
  update t.kept set draft = (public.fc_exams_save_writing_submission(jsonb_build_object('prompt_id', k.prompt, 'body', '초안')) ->> 'id')::uuid;
  assert jsonb_array_length(public.fc_exams_list_my_writing_submissions()) = 2, 'the learner lists both own submissions';
  assert jsonb_array_length(public.fc_exams_list_my_writing_submissions(k.draft_prompt)) = 0, 'none of another prompt';
end $$;

-- 6. Another learner cannot see, overwrite or join the class assignment of the learner.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_list_my_writing_submissions() = '[]'::jsonb, 'nothing of the learner shows';
  perform t.expect_error(format($q$select public.fc_exams_save_writing_submission(jsonb_build_object('id', %L, 'prompt_id', %L, 'body', 'mine'))$q$, k.draft, k.prompt), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_writing_submission(jsonb_build_object('prompt_id', %L, 'body', 'x', 'assignment_id', %L))$q$, k.prompt, k.assignment), '22023');
end $$;

-- 7. Grading: the class teacher of the assignment or an exam editor; never another teacher or the learner; never a draft.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_teacher_grade_writing(%L, 40, 'self')$q$, k.submission), '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a6', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_teacher_grade_writing(%L, 40, 'no')$q$, k.submission), '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a5', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  perform t.expect_error(format($q$select public.fc_exams_teacher_grade_writing(%L, 51, 'too much')$q$, k.submission), '22023');
  v := public.fc_exams_teacher_grade_writing(k.submission, 42, '  Good structure.  ');
  assert v @> '{"status": "graded", "teacherScore": 42, "teacherFeedback": "Good structure.", "teacherId": "00000000-0000-4000-8000-0000000000a5"}' and v ->> 'gradedAt' is not null, format('the teacher grades: %s', v);
  perform t.expect_error($q$select public.fc_exams_teacher_grade_writing(gen_random_uuid(), 10, '')$q$, '22023');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_teacher_grade_writing(k.submission, 30, null) @> '{"teacherScore": 30, "teacherId": "00000000-0000-4000-8000-0000000000a1"}', 'an exam editor overrides the grade';
  perform t.expect_error(format($q$select public.fc_exams_teacher_grade_writing(%L, 10, '')$q$, k.draft), '55000');
end $$;

rollback;
