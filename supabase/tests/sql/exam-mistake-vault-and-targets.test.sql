-- Mistake Vault and exam targets (WBS-EXM-P2-03, migration 20261216170000_create_exam_mistake_vault_and_targets), run by
-- scripts/test-db.sh.
--   ...a1 admin  ...a3 learner  ...a4 another learner
--   The exam: listening q1, q2; reading q3, q4 (as in exam-question-reports.test.sql).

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

create table t.kept (exam uuid, version uuid, format uuid);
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
  v_exam := t.test_exam('vault-1', 'Vault exam 1', v_blueprint, $j$[
    {"skill":"listening","body":"Listen and choose.","media_id":"00000000-0000-4000-8000-0000000000c1","transcript":"Man: hello.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"L1?","points":2,"options":["a","b"],"correct":1},
      {"type":"mcq","prompt":"L2?","points":2,"options":["a","b","c"],"correct":3}]},
    {"skill":"reading","body":"A short text.","source_id":"00000000-0000-4000-8000-0000000000b1","questions":[
      {"type":"mcq","prompt":"R1?","points":3,"options":["x","y"],"correct":2},
      {"type":"fill","prompt":"R2?","points":3,"correct":["Seoul"]}]}]$j$);
  update t.kept set exam = v_exam, version = public.fc_exams_publish_exam(v_exam), format = v_format;
end $$;

-- 1. Clients cannot read or write the tables directly.
do $$
begin
  perform t.expect_error($q$select count(*) from public.exam_mistake_vault$q$, '42501');
  perform t.expect_error($q$select count(*) from public.exam_targets$q$, '42501');
  perform t.expect_error($q$delete from public.exam_mistake_vault$q$, '42501');
  perform t.expect_error($q$insert into public.exam_targets (user_id, format_id, target_level) values (gen_random_uuid(), gen_random_uuid(), 2)$q$, '42501');
end $$;

-- 2. A learner saves a vault entry; the server derives exam and skill and ignores spoofed ones.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_upsert_mistake_vault(jsonb_build_object(
    'id', '00000000-0000-4000-8000-0000000000e1', 'version_id', k.version, 'question_ref', 'q3',
    'exam_id', gen_random_uuid(), 'skill', 'listening', 'box', 1, 'wrong_count', 1, 'streak', 0,
    'updated_at', '2020-01-01T00:00:00Z')) = 'saved', 'a vault entry is saved';
  perform public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', '00000000-0000-4000-8000-0000000000e2', 'version_id', k.version, 'question_ref', 'q1'));
end $$;

-- 3. A newer edit wins; an older one is ignored; another device's id for the same question updates the same row.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform public.fc_exams_upsert_mistake_vault(jsonb_build_object(
    'id', '00000000-0000-4000-8000-0000000000e1', 'version_id', k.version, 'question_ref', 'q3',
    'box', 3, 'wrong_count', 2, 'streak', 2, 'updated_at', '2020-01-05T00:00:00Z'));
  perform public.fc_exams_upsert_mistake_vault(jsonb_build_object(
    'id', '00000000-0000-4000-8000-0000000000e9', 'version_id', k.version, 'question_ref', 'q3',
    'box', 1, 'wrong_count', 9, 'streak', 0, 'updated_at', '2020-01-02T00:00:00Z'));
end $$;

-- 4. Wrong input is refused.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error($q$select public.fc_exams_upsert_mistake_vault(null)$q$, '22023');
  perform t.expect_error($q$select public.fc_exams_upsert_mistake_vault('[]'::jsonb)$q$, '22023');
  perform t.expect_error(format($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('version_id', %L, 'question_ref', 'q1'))$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'question_ref', 'q99'))$q$, k.version), '22023');
  perform t.expect_error($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', gen_random_uuid(), 'version_id', gen_random_uuid(), 'question_ref', 'q1'))$q$, '22023');
  perform t.expect_error(format($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'question_ref', 'q2', 'box', 6))$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'question_ref', 'q2', 'streak', -1))$q$, k.version), '22023');
  perform t.expect_error(format($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'question_ref', 'q2', 'wrong_count', -1))$q$, k.version), '22023');
end $$;

-- 5. Targets: saved, updated in place per format, validated.
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  assert public.fc_exams_save_target(jsonb_build_object('id', '00000000-0000-4000-8000-0000000000f1', 'format_id', k.format, 'target_level', 2, 'exam_date', '2027-04-12', 'daily_minutes', 20)) = 'saved', 'a target is saved';
  perform public.fc_exams_save_target(jsonb_build_object('id', '00000000-0000-4000-8000-0000000000f2', 'format_id', k.format, 'target_level', 1, 'target_score', 120, 'daily_minutes', 30));
  perform t.expect_error($q$select public.fc_exams_save_target(jsonb_build_object('id', gen_random_uuid(), 'format_id', gen_random_uuid(), 'target_level', 2))$q$, '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_target(jsonb_build_object('id', gen_random_uuid(), 'format_id', %L, 'target_level', 21))$q$, k.format), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_target(jsonb_build_object('id', gen_random_uuid(), 'format_id', %L))$q$, k.format), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_target(jsonb_build_object('id', gen_random_uuid(), 'format_id', %L, 'target_level', 2, 'daily_minutes', 4))$q$, k.format), '22023');
  perform t.expect_error(format($q$select public.fc_exams_save_target(jsonb_build_object('id', gen_random_uuid(), 'format_id', %L, 'target_level', 2, 'target_score', -5))$q$, k.format), '22023');
  perform t.expect_error($q$select public.fc_exams_save_target(null)$q$, '22023');
end $$;

-- 6. Another learner cannot delete the first learner's rows, and has rows of their own.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a4', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform public.fc_exams_delete_mistake_vault('00000000-0000-4000-8000-0000000000e1');
  perform public.fc_exams_delete_target('00000000-0000-4000-8000-0000000000f1');
  perform public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', '00000000-0000-4000-8000-0000000000e5', 'version_id', k.version, 'question_ref', 'q3'));
end $$;

-- 7. Without a session nothing is written.
select set_config('request.jwt.claim.sub', '', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'question_ref', 'q1'))$q$, k.version), '42501');
  perform t.expect_error(format($q$select public.fc_exams_save_target(jsonb_build_object('id', gen_random_uuid(), 'format_id', %L, 'target_level', 2))$q$, k.format), '42501');
  perform t.expect_error($q$select public.fc_exams_delete_mistake_vault(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_delete_target(gen_random_uuid())$q$, '42501');
end $$;
reset role;
set local role anon;
do $$
begin
  perform t.expect_error($q$select public.fc_exams_upsert_mistake_vault('{}'::jsonb)$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_save_target('{}'::jsonb)$q$, '42501');
end $$;

-- 8. What was stored.
reset role;
do $$
declare
  k t.kept := (select kept from t.kept kept);
  m public.exam_mistake_vault;
  g public.exam_targets;
begin
  select * into m from public.exam_mistake_vault where user_id = '00000000-0000-4000-8000-0000000000a3' and question_ref = 'q3';
  assert m.id = '00000000-0000-4000-8000-0000000000e1', 'the first id is kept';
  assert m.exam_id = k.exam and m.skill = 'reading', 'exam and skill come from the version, not from the client';
  assert m.box = 3 and m.wrong_count = 2 and m.streak = 2, 'the newer edit won and the older one was ignored';
  assert m.updated_at = '2020-01-05T00:00:00Z'::timestamptz, 'updated_at is the newest edit';
  select * into m from public.exam_mistake_vault where id = '00000000-0000-4000-8000-0000000000e2';
  assert m.skill = 'listening' and m.box = 1 and m.wrong_count = 1 and m.streak = 0, 'defaults fill a minimal entry';
  assert (select count(*) from public.exam_mistake_vault) = 3, 'three entries in all';
  select * into g from public.exam_targets where user_id = '00000000-0000-4000-8000-0000000000a3';
  assert g.id = '00000000-0000-4000-8000-0000000000f1', 'one target per format keeps its first id';
  assert g.target_level = 1 and g.target_score = 120 and g.exam_date is null and g.daily_minutes = 30, 'the target was updated';
  assert (select count(*) from public.exam_targets) = 1, 'one target in all';
end $$;

-- 9. The owner deletes own rows.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
begin
  perform public.fc_exams_delete_mistake_vault('00000000-0000-4000-8000-0000000000e1');
  perform public.fc_exams_delete_target('00000000-0000-4000-8000-0000000000f1');
end $$;
reset role;
do $$
begin
  assert not exists (select 1 from public.exam_mistake_vault where id = '00000000-0000-4000-8000-0000000000e1'), 'the entry is deleted';
  assert not exists (select 1 from public.exam_targets), 'the target is deleted';
  assert (select count(*) from public.exam_mistake_vault) = 2, 'the other entries stay';
end $$;

-- 10. A trial version never takes a vault entry.
set local session_replication_role = replica;
update public.exam_versions set trial = true, unpublished_at = coalesce(unpublished_at, now()) where id = (select version from t.kept);
set local session_replication_role = origin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare k t.kept := (select kept from t.kept kept);
begin
  perform t.expect_error(format($q$select public.fc_exams_upsert_mistake_vault(jsonb_build_object('id', gen_random_uuid(), 'version_id', %L, 'question_ref', 'q4'))$q$, k.version), '22023');
end $$;

rollback;
