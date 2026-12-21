-- Live mock arena and class weak-spot autopilot (WBS-EXM-P4-01, WBS-EXM-P4-03, migration
-- 20261216190000_create_exam_arena_and_class_heatmap), run by scripts/test-db.sh.
--   ...a1 admin  ...a3 learner  ...a4 another learner  ...a5 class teacher  ...a6 teacher of no class  ...a7 learner outside the class
--   The exam: listening q1, q2 (2 points each); reading q3, q4 (3 points each); 10 points in all.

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
create function t.expect_message(stmt text, state text, message text) returns void language plpgsql as $$
declare got text; got_message text;
begin
  begin
    execute stmt;
  exception when others then
    got := sqlstate;
    got_message := sqlerrm;
  end;
  if got is distinct from state or got_message is distinct from message then
    raise exception 'expected % % but got % % for: %', state, message, coalesce(got, 'success'), got_message, stmt;
  end if;
end;
$$;
\ir exam-fixture.psql

create table t.kept (exam uuid, version uuid, live uuid, closed uuid, hidden uuid, class uuid, assignment uuid, drill uuid, recent uuid, grace uuid);
grant all on t.kept to public;
insert into t.kept default values;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000a4', 'other@example.test'),
  ('00000000-0000-4000-8000-0000000000a5', 'teacher@example.test'),
  ('00000000-0000-4000-8000-0000000000a6', 'stranger@example.test'),
  ('00000000-0000-4000-8000-0000000000a7', 'outsider@example.test'),
  ('00000000-0000-4000-8000-0000000000a8', 'forger@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a1', 'admin');
insert into public.content_sources (id, name, license, license_note) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored', null);
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1.mp3', 'audio', 'audio/mpeg', 1000, 'clip.mp3', 'published', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_blueprint uuid := t.test_frame(
    '[{"skill":"listening","question_count":2,"duration_seconds":60,"max_score":4},{"skill":"reading","question_count":2,"duration_seconds":90,"max_score":6}]',
    '[{"level":0,"min_total":0},{"level":1,"min_total":4},{"level":2,"min_total":8}]');
  v_exam uuid;
begin
  v_exam := t.test_exam('arena-1', 'Arena exam 1', v_blueprint, $j$[
    {"skill":"listening","body":"Listen and choose.","media_id":"00000000-0000-4000-8000-0000000000c1","transcript":"Man: hello.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"L1?","points":2,"options":["a","b"],"correct":1},
      {"type":"mcq","prompt":"L2?","points":2,"options":["a","b","c"],"correct":3}]},
    {"skill":"reading","body":"A short text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"R1?","points":3,"options":["x","y"],"correct":2},
      {"type":"fill","prompt":"R2?","points":3,"correct":["Seoul"]}]}]$j$);
  update t.kept set exam = v_exam, version = public.fc_exams_publish_exam(v_exam);
end $$;
reset role;

-- Events: a live one, a closed one, an unpublished one. Mock attempts written straight in, with their results:
-- ...d1 learner 8/10 during the live event, ...d2 other 4/10, ...d3 outsider 8/10, ...d4 learner before the event,
-- ...d5 learner still in progress, ...d6 learner practice.
do $$
declare k t.kept := (select kept from t.kept kept); v_scale uuid;
begin
  select v.scale_id into v_scale from public.exam_versions v where v.id = k.version;
  update t.kept set live = gen_random_uuid(), closed = gen_random_uuid(), hidden = gen_random_uuid(), class = gen_random_uuid(), assignment = gen_random_uuid();
  k := (select kept from t.kept kept);
  insert into public.exam_arena_events (id, exam_id, version_id, title, starts_at, ends_at, published) values
    (k.live, k.exam, k.version, 'Sunday arena', now() - interval '2 hours', now() + interval '2 hours', true),
    (k.closed, k.exam, k.version, 'Last week', now() - interval '8 days', now() - interval '7 days', true),
    (k.hidden, k.exam, k.version, 'Draft arena', now() - interval '1 hour', now() + interval '1 hour', false);
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at) values
    ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a3', k.version, 'mock', null, 'submitted', now() - interval '90 minutes', now() - interval '30 minutes', now() - interval '60 minutes'),
    ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000a4', k.version, 'mock', null, 'expired', now() - interval '90 minutes', now() - interval '60 minutes', now() - interval '60 minutes'),
    ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000a7', k.version, 'mock', null, 'submitted', now() - interval '75 minutes', now() - interval '20 minutes', now() - interval '50 minutes'),
    ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000a3', k.version, 'mock', null, 'submitted', now() - interval '3 hours', now() - interval '2 hours', now() - interval '150 minutes'),
    ('00000000-0000-4000-8000-0000000000d5', '00000000-0000-4000-8000-0000000000a3', k.version, 'mock', null, 'in_progress', now() - interval '10 minutes', now() + interval '50 minutes', null);
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, submitted_at) values
    ('00000000-0000-4000-8000-0000000000d6', '00000000-0000-4000-8000-0000000000a3', k.version, 'practice', 'reading', 'submitted', now() - interval '70 minutes', now() - interval '65 minutes');
  insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail, user_id) values
    ('00000000-0000-4000-8000-0000000000d1', v_scale, 8, 10, 3, 4, 4, 2, 1800000, '[]', '[]', '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d2', v_scale, 4, 10, 2, 3, 4, 1, 1800000, '[]', '[]', '00000000-0000-4000-8000-0000000000a4'),
    ('00000000-0000-4000-8000-0000000000d3', v_scale, 8, 10, 3, 4, 4, 2, 1500000, '[]', '[]', '00000000-0000-4000-8000-0000000000a7'),
    ('00000000-0000-4000-8000-0000000000d4', v_scale, 10, 10, 4, 4, 4, 2, 1800000, '[]', '[]', '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d6', v_scale, 6, 6, 2, 2, 2, null, 60000, '[]', '[]', '00000000-0000-4000-8000-0000000000a3');
  insert into public.exam_attempt_answers (attempt_id, question_ref, answer, user_id) values
    ('00000000-0000-4000-8000-0000000000d1', 'q1', '1', '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d1', 'q2', '1', '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d1', 'q3', '2', '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d1', 'q4', '"Seoul"', '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000d2', 'q1', '1', '00000000-0000-4000-8000-0000000000a4'),
    ('00000000-0000-4000-8000-0000000000d2', 'q2', '3', '00000000-0000-4000-8000-0000000000a4'),
    ('00000000-0000-4000-8000-0000000000d2', 'q3', '1', '00000000-0000-4000-8000-0000000000a4'),
    ('00000000-0000-4000-8000-0000000000d3', 'q1', '1', '00000000-0000-4000-8000-0000000000a7'),
    ('00000000-0000-4000-8000-0000000000d3', 'q3', '2', '00000000-0000-4000-8000-0000000000a7'),
    ('00000000-0000-4000-8000-0000000000d3', 'q4', '"seoul"', '00000000-0000-4000-8000-0000000000a7');
  insert into public.user_profiles (user_id, display_name) values ('00000000-0000-4000-8000-0000000000a3', 'Mina Profile')
  on conflict (user_id) do update set display_name = excluded.display_name;
end $$;

-- 1. Clients cannot read or write the three tables directly.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
begin
  perform t.expect_error($q$select count(*) from public.exam_arena_events$q$, '42501');
  perform t.expect_error($q$select count(*) from public.exam_arena_entries$q$, '42501');
  perform t.expect_error($q$select count(*) from public.class_remediation_drills$q$, '42501');
  perform t.expect_error($q$insert into public.exam_arena_entries (event_id, user_id) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000a3')$q$, '42501');
end $$;

-- 2. The list holds the published events with their status, never the unpublished one.
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_list_arena_events();
begin
  assert jsonb_array_length(v) = 2, format('two published events: %s', v);
  assert v -> 0 @> jsonb_build_object('id', k.live, 'status', 'live', 'examTitle', 'Arena exam 1', 'participantCount', 0, 'myEntry', null), format('the live event first: %s', v);
  assert v -> 1 @> jsonb_build_object('id', k.closed, 'status', 'closed'), format('the closed event: %s', v);
end $$;

-- 3. Joining: anonymous by default, a public name only on opt-in (the profile name when none is given), never a closed or hidden event.
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  v := public.fc_exams_join_arena_event(k.live);
  assert v @> '{"publicOptIn": false, "displayName": "", "status": "live", "submittedAt": null}', format('anonymous by default: %s', v);
  v := public.fc_exams_join_arena_event(k.live, true);
  assert v @> '{"publicOptIn": true, "displayName": "Mina Profile"}', format('the profile name on opt-in: %s', v);
  v := public.fc_exams_join_arena_event(k.live, true, '  Mina  ');
  assert v @> '{"publicOptIn": true, "displayName": "Mina"}', format('the given name, trimmed: %s', v);
  perform t.expect_error(format($q$select public.fc_exams_join_arena_event(%L)$q$, k.closed), '55000');
  perform t.expect_error(format($q$select public.fc_exams_join_arena_event(%L)$q$, k.hidden), '22023');
  perform t.expect_error(format($q$select public.fc_exams_join_arena_event(%L, true, repeat('x', 61))$q$, k.live), '22023');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  v := public.fc_exams_join_arena_event(k.live, false, 'Secret');
  assert v @> '{"publicOptIn": false, "displayName": ""}', format('an anonymous entry keeps no name: %s', v);
  perform t.expect_error(format($q$select public.fc_exams_join_arena_event(%L, true, '')$q$, k.live), '22023');
end $$;

-- 4. Submitting: only an own, finished, non-trial mock of the event version started during the event, and only one.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  perform t.expect_error(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d4')$q$, k.live), '22023');
  perform t.expect_error(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d5')$q$, k.live), '22023');
  perform t.expect_error(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d6')$q$, k.live), '22023');
  perform t.expect_error(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d2')$q$, k.live), '22023');
  perform t.expect_error(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d1')$q$, k.hidden), '22023');
  perform t.expect_error(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d1')$q$, k.closed), '22023');
  v := public.fc_exams_submit_arena_entry(k.live, '00000000-0000-4000-8000-0000000000d1');
  assert v @> '{"rank": 1, "percentile": 100.0, "entry": {"attemptId": "00000000-0000-4000-8000-0000000000d1", "totalScore": 8, "maxScore": 10, "durationMs": 1800000, "displayName": "Mina"}}', format('the first entry: %s', v);
  assert v = public.fc_exams_submit_arena_entry(k.live, '00000000-0000-4000-8000-0000000000d1'), 'submitting the same attempt again changes nothing';
end $$;
reset role;
update public.exam_attempts set started_at = now() - interval '100 minutes', deadline_at = now() - interval '40 minutes' where id = '00000000-0000-4000-8000-0000000000d4';
set local role authenticated;
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_message(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d4')$q$, k.live), '22023', 'arena_not_first_attempt');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_submit_arena_entry(k.live, '00000000-0000-4000-8000-0000000000d2');
begin
  assert v @> '{"rank": 2, "percentile": 50.0}', format('the lower score: %s', v);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a7', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_submit_arena_entry(k.live, '00000000-0000-4000-8000-0000000000d3');
begin
  assert v @> '{"rank": 1, "entry": {"publicOptIn": false, "displayName": ""}}' and (v ->> 'percentile')::numeric = 100, format('a submit without joining enters anonymously, tied first: %s', v);
end $$;

-- 5. Standings: counts, average, histogram, rank and percentile of the caller, a top list that names only who opted in.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_get_arena_standings(k.live); v_board jsonb := v -> 'leaderboard';
begin
  assert v @> '{"status": "live", "participantCount": 3, "submittedCount": 3, "averageScore": 6.7, "topScore": 8, "maxScore": 10, "myRank": 3, "myPercentile": 33.3}', format('the standings: %s', v);
  assert jsonb_array_length(v -> 'histogram') = 10 and v -> 'histogram' -> 0 = '{"from": 0, "to": 1, "count": 0}'
    and (v -> 'histogram' -> 4 ->> 'count')::int = 1 and (v -> 'histogram' -> 8 ->> 'count')::int = 2 and v -> 'histogram' -> 9 = '{"from": 9, "to": 10, "count": 0}', format('the histogram: %s', v -> 'histogram');
  assert jsonb_array_length(v_board) = 3, format('three on the board: %s', v_board);
  assert v_board -> 0 @> '{"rank": 1, "displayName": null, "durationMs": 1500000, "isMe": false}' and v_board -> 1 @> '{"rank": 1, "displayName": "Mina"}'
    and v_board -> 2 @> '{"rank": 3, "displayName": null, "isMe": true}', format('the board: %s', v_board);
  assert v_board::text not like '%userId%' and v_board::text not like '%00000000-0000-4000-8000-0000000000a%', 'the board shows no account';
  perform t.expect_error(format($q$select public.fc_exams_get_arena_standings(%L)$q$, k.hidden), '22023');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a6', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_get_arena_standings(k.live);
begin
  assert v @> '{"myEntry": null, "myRank": null, "myPercentile": null}', format('a learner who did not join: %s', v);
end $$;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error($q$select public.fc_exams_list_arena_events()$q$, '42501');
  perform t.expect_error(format($q$select public.fc_exams_get_arena_standings(%L)$q$, k.live), '42501');
end $$;
reset role;

-- 5b. Server-side admission: the score is graded again from the saved answers (a forged result is ignored), a partial mock is
-- refused, nothing before the event opens or after it ends plus 5 minutes, a new entry never after the end, and only the first full mock
-- of the window by server arrival (...da, received after ...d9, is refused although its device start time is earlier).
do $$
declare k t.kept := (select kept from t.kept kept); v_scale uuid;
begin
  select v.scale_id into v_scale from public.exam_versions v where v.id = k.version;
  update t.kept set recent = gen_random_uuid(), grace = gen_random_uuid();
  k := (select kept from t.kept kept);
  insert into public.exam_arena_events (id, exam_id, version_id, title, starts_at, ends_at, published) values
    (k.recent, k.exam, k.version, 'Ended ten minutes ago', now() - interval '2 hours', now() - interval '10 minutes', true),
    (k.grace, k.exam, k.version, 'Ended two minutes ago', now() - interval '2 hours', now() - interval '2 minutes', true);
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at) values
    ('00000000-0000-4000-8000-0000000000d7', '00000000-0000-4000-8000-0000000000a8', k.version, 'mock', null, 'submitted', now() - interval '60 minutes', now() - interval '10 minutes', now() - interval '30 minutes'),
    ('00000000-0000-4000-8000-0000000000d8', '00000000-0000-4000-8000-0000000000a6', k.version, 'mock', 'listening', 'submitted', now() - interval '30 minutes', now() - interval '10 minutes', now() - interval '20 minutes'),
    ('00000000-0000-4000-8000-0000000000d9', '00000000-0000-4000-8000-0000000000a6', k.version, 'mock', null, 'submitted', now() - interval '90 minutes', now() - interval '30 minutes', now() - interval '60 minutes'),
    ('00000000-0000-4000-8000-0000000000da', '00000000-0000-4000-8000-0000000000a6', k.version, 'mock', null, 'submitted', now() - interval '100 minutes', now() - interval '40 minutes', now() - interval '70 minutes'),
    ('00000000-0000-4000-8000-0000000000db', '00000000-0000-4000-8000-0000000000a1', k.version, 'mock', null, 'submitted', now() - interval '70 minutes', now() - interval '10 minutes', now() - interval '45 minutes'),
    ('00000000-0000-4000-8000-0000000000dc', '00000000-0000-4000-8000-0000000000a1', k.version, 'mock', null, 'submitted', now() - interval '40 minutes', now() + interval '20 minutes', now() - interval '20 minutes');
  insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail, user_id)
  select a.id, v_scale, 10, 10, 4, 4, 4, 2, 1, '[]', '[]', a.user_id
  from public.exam_attempts a where a.id in ('00000000-0000-4000-8000-0000000000d7', '00000000-0000-4000-8000-0000000000d8', '00000000-0000-4000-8000-0000000000d9',
    '00000000-0000-4000-8000-0000000000da', '00000000-0000-4000-8000-0000000000db', '00000000-0000-4000-8000-0000000000dc');
  insert into public.exam_attempt_answers (attempt_id, question_ref, answer, user_id) values
    ('00000000-0000-4000-8000-0000000000d7', 'q1', '2', '00000000-0000-4000-8000-0000000000a8'),
    ('00000000-0000-4000-8000-0000000000d7', 'q4', '"Busan"', '00000000-0000-4000-8000-0000000000a8'),
    ('00000000-0000-4000-8000-0000000000dc', 'q1', '1', '00000000-0000-4000-8000-0000000000a1'),
    ('00000000-0000-4000-8000-0000000000dc', 'q2', '3', '00000000-0000-4000-8000-0000000000a1'),
    ('00000000-0000-4000-8000-0000000000dc', 'q3', '2', '00000000-0000-4000-8000-0000000000a1'),
    ('00000000-0000-4000-8000-0000000000dc', 'q4', '"Seoul"', '00000000-0000-4000-8000-0000000000a1');
  insert into public.exam_arena_entries (event_id, user_id, joined_at) values (k.grace, '00000000-0000-4000-8000-0000000000a6', now() - interval '1 hour');
  insert into public.exam_arena_events (id, exam_id, version_id, title, starts_at, ends_at, published) values
    ('00000000-0000-4000-8000-0000000000e9', k.exam, k.version, 'Starts in an hour', now() + interval '1 hour', now() + interval '3 hours', true);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a8', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  v := public.fc_exams_submit_arena_entry(k.live, '00000000-0000-4000-8000-0000000000d7');
  assert v @> '{"rank": 4, "entry": {"totalScore": 0, "maxScore": 10, "durationMs": 1800000}}', format('a forged 10/10 result is graded 0 on the server: %s', v);
  perform t.expect_message(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d7')$q$, k.recent), '22023', 'arena_closed');
  perform t.expect_message(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d7')$q$, k.grace), '22023', 'arena_closed');
  perform t.expect_message($q$select public.fc_exams_submit_arena_entry('00000000-0000-4000-8000-0000000000e9', '00000000-0000-4000-8000-0000000000d7')$q$, '22023', 'arena_not_open');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a6', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  perform t.expect_message(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000d8')$q$, k.live), '22023', 'arena_partial_mock');
  perform t.expect_message(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000da')$q$, k.grace), '22023', 'arena_not_first_attempt');
  v := public.fc_exams_submit_arena_entry(k.grace, '00000000-0000-4000-8000-0000000000d9');
  assert v @> '{"rank": 1, "entry": {"totalScore": 0, "maxScore": 10}}', format('a learner who joined in time submits during the grace: %s', v);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb;
begin
  perform t.expect_message(format($q$select public.fc_exams_submit_arena_entry(%L, '00000000-0000-4000-8000-0000000000dc')$q$, k.live), '22023', 'arena_not_first_attempt');
  v := public.fc_exams_submit_arena_entry(k.live, '00000000-0000-4000-8000-0000000000db');
  assert v @> '{"entry": {"attemptId": "00000000-0000-4000-8000-0000000000db", "totalScore": 0}}', format('only the first sitting counts: %s', v);
end $$;
reset role;

-- The class of ...a5 with the learners ...a3 and ...a4; ...a7 left it. Counted assignment attempts with their detail:
-- ...e1 learner: q1 wrong, q2 right, q3 blank, q4 wrong (2/10); ...e2 other: q1 wrong, rest right (8/10);
-- ...e3 outsider (left the class): all wrong; ...e4 learner, pending verification: not counted.
do $$
declare k t.kept := (select kept from t.kept kept); v_scale uuid;
begin
  select v.scale_id into v_scale from public.exam_versions v where v.id = k.version;
  insert into public.classes (id, owner_user_id, name, join_code) values (k.class, '00000000-0000-4000-8000-0000000000a5', 'Lớp luyện thi', 'ARENA234');
  insert into public.class_members (class_id, user_id, role, left_at) values
    (k.class, '00000000-0000-4000-8000-0000000000a5', 'teacher', null),
    (k.class, '00000000-0000-4000-8000-0000000000a3', 'student', null),
    (k.class, '00000000-0000-4000-8000-0000000000a4', 'student', null),
    (k.class, '00000000-0000-4000-8000-0000000000a7', 'student', now());
  insert into public.class_assignments (id, class_id, version_id, mode, max_attempts, grading_policy, created_by)
    values (k.assignment, k.class, k.version, 'mock', null, 'highest', '00000000-0000-4000-8000-0000000000a5');
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, assignment_id, assignment_status) values
    ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a3', k.version, 'mock', null, 'submitted', now() - interval '5 hours', now() - interval '4 hours', now() - interval '4 hours', k.assignment, 'counted'),
    ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000a4', k.version, 'mock', null, 'submitted', now() - interval '5 hours', now() - interval '4 hours', now() - interval '4 hours', k.assignment, 'counted'),
    ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000a7', k.version, 'mock', null, 'submitted', now() - interval '5 hours', now() - interval '4 hours', now() - interval '4 hours', k.assignment, 'counted'),
    ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000a3', k.version, 'mock', null, 'submitted', now() - interval '3 hours', now() - interval '2 hours', now() - interval '2 hours', k.assignment, 'pending_verification');
  insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail, user_id) values
    ('00000000-0000-4000-8000-0000000000e1', v_scale, 2, 10, 1, 3, 4, 0, 1000, '[]', '[
      {"ref":"q1","number":1,"skill":"listening","answered":true,"correct":false},{"ref":"q2","number":2,"skill":"listening","answered":true,"correct":true},
      {"ref":"q3","number":3,"skill":"reading","answered":false,"correct":false},{"ref":"q4","number":4,"skill":"reading","answered":true,"correct":false}]', '00000000-0000-4000-8000-0000000000a3'),
    ('00000000-0000-4000-8000-0000000000e2', v_scale, 8, 10, 3, 4, 4, 2, 1000, '[]', '[
      {"ref":"q1","number":1,"skill":"listening","answered":true,"correct":false},{"ref":"q2","number":2,"skill":"listening","answered":true,"correct":true},
      {"ref":"q3","number":3,"skill":"reading","answered":true,"correct":true},{"ref":"q4","number":4,"skill":"reading","answered":true,"correct":true}]', '00000000-0000-4000-8000-0000000000a4'),
    ('00000000-0000-4000-8000-0000000000e3', v_scale, 0, 10, 0, 4, 4, 0, 1000, '[]', '[
      {"ref":"q1","number":1,"skill":"listening","answered":true,"correct":false},{"ref":"q2","number":2,"skill":"listening","answered":true,"correct":false},
      {"ref":"q3","number":3,"skill":"reading","answered":true,"correct":false},{"ref":"q4","number":4,"skill":"reading","answered":true,"correct":false}]', '00000000-0000-4000-8000-0000000000a7'),
    ('00000000-0000-4000-8000-0000000000e4', v_scale, 0, 10, 0, 0, 4, 0, 1000, '[]', '[
      {"ref":"q2","number":2,"skill":"listening","answered":false,"correct":false}]', '00000000-0000-4000-8000-0000000000a3');
end $$;

-- 6. Weak spots: only the class teacher; the most missed questions first; the weakest students first.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a6', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_get_class_weak_spots(%L)$q$, k.class), '42501');
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, 'Drill', array['q1'])$q$, k.class, k.version), '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_get_class_weak_spots(%L)$q$, k.class), '42501');
  assert public.fc_exams_list_my_remediations() = '[]'::jsonb, 'no drill yet';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a5', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_get_class_weak_spots(k.class); q jsonb := v -> 'questions'; s jsonb := v -> 'studentsNeedingHelp';
begin
  assert (v ->> 'attemptCount')::int = 2, format('only the counted attempts of current students: %s', v);
  assert jsonb_array_length(q) = 4 and q -> 0 @> jsonb_build_object('versionId', k.version, 'ref', 'q1', 'number', 1, 'skill', 'listening', 'attemptCount', 2, 'wrongCount', 2, 'blankCount', 0, 'wrongRate', 1.0), format('q1 is missed by all: %s', q);
  assert q -> 1 @> '{"ref": "q3", "wrongCount": 0, "blankCount": 1, "wrongRate": 0.5}' and q -> 2 @> '{"ref": "q4", "wrongCount": 1, "wrongRate": 0.5}' and q -> 3 @> '{"ref": "q2", "wrongRate": 0}', format('the order: %s', q);
  assert jsonb_array_length(s) = 2 and s -> 0 @> '{"userId": "00000000-0000-4000-8000-0000000000a3", "displayName": "Mina Profile", "attemptCount": 1, "averagePercent": 20.0, "weakestSkill": "reading"}'
    and s -> 1 @> '{"userId": "00000000-0000-4000-8000-0000000000a4", "averagePercent": 80.0, "weakestSkill": "listening"}', format('the students: %s', s);
  assert v -> 'remediations' = '[]'::jsonb, 'no drill yet';
  assert (public.fc_exams_get_class_weak_spots(k.class, gen_random_uuid()) ->> 'attemptCount')::int = 0, 'nothing of another version';
end $$;

-- 7. Remediation drills: validated, then listed for the teacher and every active member.
do $$
declare k t.kept := (select kept from t.kept kept); v_id uuid; v jsonb;
begin
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, '  ', array['q1'])$q$, k.class, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, 'Drill', array[]::text[])$q$, k.class, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, 'Drill', array['q1', 'q1'])$q$, k.class, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, 'Drill', array['q1', 'q9'])$q$, k.class, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, gen_random_uuid(), 'Drill', array['q1'])$q$, k.class), '22023');
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, 'Drill', array['q1'], now() - interval '1 hour')$q$, k.class, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, 'Drill', (select array_agg('q' || n) from generate_series(1, 51) n))$q$, k.class, k.version), '22023');
  v_id := public.fc_exams_assign_class_remediation(k.class, k.version, ' Listening fix ', array['q3', 'q1'], now() + interval '2 days');
  update t.kept set drill = v_id;
  v := public.fc_exams_get_class_weak_spots(k.class) -> 'remediations';
  assert jsonb_array_length(v) = 1 and v -> 0 @> jsonb_build_object('id', v_id, 'title', 'Listening fix', 'questionRefs', jsonb_build_array('q3', 'q1'), 'examTitle', 'Arena exam 1', 'createdBy', '00000000-0000-4000-8000-0000000000a5')
    and v -> 0 -> 'questions' = '[{"ref": "q3", "number": 3, "skill": "reading"}, {"ref": "q1", "number": 1, "skill": "listening"}]', format('the drill: %s', v);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_list_my_remediations();
begin
  assert jsonb_array_length(v) = 1 and v -> 0 @> jsonb_build_object('id', k.drill, 'className', 'Lớp luyện thi', 'versionId', k.version), format('a member sees the drill: %s', v);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a5', true);
do $$
begin
  assert public.fc_exams_list_my_remediations() = '[]'::jsonb, 'the teacher does not get the drill as a learner';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a7', true);
do $$
begin
  assert public.fc_exams_list_my_remediations() = '[]'::jsonb, 'a learner who left sees nothing';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a6', true);
do $$
begin
  assert public.fc_exams_list_my_remediations() = '[]'::jsonb, 'a stranger sees nothing';
end $$;
reset role;

-- 8. A malformed result detail (a number that is no number, a verdict that is no boolean, a question twice, a stray value) is
-- skipped, numbers and skills come from the version index, the class lists its exam versions under any filter, and a retired
-- version takes no new drill.
do $$
declare k t.kept := (select kept from t.kept kept); v_scale uuid;
begin
  select v.scale_id into v_scale from public.exam_versions v where v.id = k.version;
  insert into public.exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, assignment_id, assignment_status) values
    ('00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000a4', k.version, 'mock', null, 'submitted', now() - interval '3 hours', now() - interval '2 hours', now() - interval '2 hours', k.assignment, 'counted');
  insert into public.exam_results (attempt_id, scale_id, total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail, user_id) values
    ('00000000-0000-4000-8000-0000000000e5', v_scale, 0, 10, 0, 1, 4, 0, 1000, '[]', '[
      {"ref":"q1","number":"bad","skill":"x","answered":true,"correct":"yes"},
      {"ref":"q2","number":"two","skill":"x","answered":true,"correct":false},
      {"ref":"q2","number":2,"skill":"listening","answered":true,"correct":false},
      {"ref":"q9","number":9,"answered":true,"correct":false},
      "junk", 7]', '00000000-0000-4000-8000-0000000000a4');
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a5', true);
do $$
declare k t.kept := (select kept from t.kept kept); v jsonb := public.fc_exams_get_class_weak_spots(k.class); q jsonb := v -> 'questions'; v_q1 jsonb; v_q2 jsonb;
begin
  select x into v_q1 from jsonb_array_elements(q) x where x ->> 'ref' = 'q1';
  select x into v_q2 from jsonb_array_elements(q) x where x ->> 'ref' = 'q2';
  assert (v ->> 'attemptCount')::int = 3 and jsonb_array_length(q) = 4, format('the malformed attempt counts, its bad rows do not: %s', v);
  assert v_q1 @> '{"attemptCount": 2, "number": 1, "skill": "listening"}', format('a verdict that is no boolean is skipped: %s', v_q1);
  assert v_q2 @> '{"attemptCount": 3, "wrongCount": 1, "number": 2, "skill": "listening"}', format('a question twice in one attempt counts once, with the index number and skill: %s', v_q2);
  assert v -> 'versions' = jsonb_build_array(jsonb_build_object('versionId', k.version, 'examId', k.exam, 'examTitle', 'Arena exam 1', 'versionNumber', 1, 'available', true)), format('the class versions: %s', v -> 'versions');
  v := public.fc_exams_get_class_weak_spots(k.class, gen_random_uuid());
  assert (v ->> 'attemptCount')::int = 0 and jsonb_array_length(v -> 'versions') = 1, format('the version list does not depend on the filter: %s', v);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform public.fc_exams_unpublish_exam(k.exam);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a5', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_assign_class_remediation(%L, %L, 'Drill', array['q1'])$q$, k.class, k.version), '22023');
  assert public.fc_exams_get_class_weak_spots(k.class) -> 'versions' -> 0 @> '{"available": false}', 'a retired version stays in the list, marked unavailable';
end $$;

rollback;
