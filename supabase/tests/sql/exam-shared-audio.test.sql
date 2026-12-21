-- One audio file for a whole listening exam (20261115000000_exam_shared_section_audio.sql, authored through
-- 20261116010000_exam_authoring_simple.sql), run by scripts/test-db.sh.
--   ...a1 admin.  source ...b1 self authored.  media ...c1 the exam's recording, ...c2 a clip of its own.
-- Groups keep their own lead-in and say where their part of the shared file starts; the snapshot carries that start only
-- when it is set, so a group with its own clip publishes exactly as before.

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

create table t.ids (name text primary key, id uuid not null);
grant all on t.ids to public;
create function t.id(p_name text) returns uuid language sql as $$ select id from t.ids where name = p_name $$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a1', 'admin');
insert into public.content_sources (id, name, license, license_note) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored', null);
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1.mp3', 'audio', 'audio/mpeg', 1000, 'section.mp3'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c2.mp3', 'audio', 'audio/mpeg', 1000, 'own.mp3');

-- 1. An editor writes a one-file exam: two groups share the exam's file from their own start; a one-file-per-group exam
-- has a group with a clip of its own.
reset role;
insert into t.ids values ('frame', t.test_frame('[{"skill":"listening","question_count":3,"duration_seconds":600,"max_score":3}]', '[{"level":0,"min_total":0}]'));
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Shared audio', 'shared-audio', t.id('frame'), 'single', false);
  v_clips uuid := public.fc_exams_create_exam('Own clips', 'own-clips', t.id('frame'), 'per_group', false);
  v_first uuid; v_second uuid; v_own uuid;
  v_question jsonb := '{"type":"mcq","prompt":"One","options":[{"body":"a"},{"body":"b"}],"correct":1}';
begin
  perform public.fc_exams_update_exam(v_exam, 'Shared audio', 'shared-audio', 'single', '00000000-0000-4000-8000-0000000000c1');
  v_first := public.fc_exams_save_group(v_exam, null, '{"body":"[1~3] lead-in","audio_start_ms":0}');
  v_second := public.fc_exams_save_group(v_exam, null, '{"body":"[4~8] lead-in","audio_start_ms":205000}');
  perform public.fc_exams_save_question(v_exam, v_first, null, v_question);
  perform public.fc_exams_save_question(v_exam, v_second, null, v_question);
  perform t.expect_error(format($q$select public.fc_exams_save_group(%L, %L, '{"audio_start_ms":-1}')$q$, v_exam, v_first), '23514');
  -- A group with a clip of its own has no start, whatever it is sent.
  v_own := public.fc_exams_save_group(v_clips, null, '{"body":"Own clip.","media_id":"00000000-0000-4000-8000-0000000000c2","audio_start_ms":5000}');
  perform public.fc_exams_save_question(v_clips, v_own, null, v_question);
  insert into t.ids values ('exam', v_exam), ('clips', v_clips), ('first', v_first), ('second', v_second), ('own', v_own);
end $$;
reset role;

do $$
begin
  assert (select audio_start_ms from public.question_groups where id = t.id('own')) is null, 'a clip of its own has no start';
  assert (select audio_start_ms from public.question_groups where id = t.id('first')) = 0, 'a part may start at the very beginning';
  assert (select audio_start_ms from public.question_groups where id = t.id('second')) = 205000, 'the start is kept';
  assert (select count(*) from public.question_groups where id in (t.id('first'), t.id('second')) and media_id = '00000000-0000-4000-8000-0000000000c1' and kind = 'audio') = 2, 'both play the exam''s file';
end $$;

-- 2. Published, the groups name their start; the shared file is one media id.
do $$
declare
  v_built jsonb := public.fc_exams_build_snapshot(t.id('exam'));
  v_groups jsonb := v_built #> '{snapshot,groups}';
  v_own jsonb := public.fc_exams_build_snapshot(t.id('clips')) #> '{snapshot,groups}';
begin
  assert not (v_own -> 0 ? 'audio_start_ms'), 'a group with its own clip publishes as before';
  assert (v_groups -> 0 ->> 'audio_start_ms')::integer = 0 and (v_groups -> 1 ->> 'audio_start_ms')::integer = 205000, 'each group names its start';
  assert v_groups -> 1 ->> 'body' = '[4~8] lead-in', 'each group keeps its lead-in';
  assert v_built -> 'media_ids' = '["00000000-0000-4000-8000-0000000000c1"]'::jsonb, 'the shared file is listed once';
  assert jsonb_array_length(public.fc_exams_list_scope_groups(v_built -> 'snapshot', 'listening')) = 2
    and (public.fc_exams_list_scope_groups(v_built -> 'snapshot', 'listening') -> 1 ->> 'audio_start_ms')::integer = 205000,
    'the learner payload carries the start';
end $$;

rollback;
select 'exam-shared-audio: ok' as result;
