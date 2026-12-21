-- Exams authored in place (20261116010000_exam_authoring_simple.sql), run by scripts/test-db.sh.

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

-- Frames ---------------------------------------------------------------------------------------------------------------------

do $$
declare
  v_listening public.exam_blueprint_sections;
begin
  assert (select count(*) from public.exam_blueprints where status = 'active') = 8, 'eight active frames';
  assert (
    select string_agg(f.code || ':' || s.skill || ':' || b.edition, ',' order by f.code, s.skill, b.effective_from desc)
    from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id join public.exam_blueprint_sections s on s.blueprint_id = b.id
    where b.status = 'active'
  ) = 'topik-i:listening:83–,topik-i:listening:35–64,topik-i:reading:83–,topik-i:reading:35–64,'
      || 'topik-ii:listening:83–,topik-ii:listening:35–64,topik-ii:reading:83–,topik-ii:reading:35–64', 'one frame per level, skill and edition';
  assert not exists (
    select 1 from public.exam_blueprints b where b.status = 'active' and (select count(*) from public.exam_blueprint_sections s where s.blueprint_id = b.id) <> 1
  ), 'one section per frame';
  assert not exists (
    select 1 from public.exam_blueprint_sections s join public.exam_blueprints b on b.id = s.blueprint_id
    where b.status = 'active' and (cardinality(s.points) <> s.question_count or public.fc_common_sum_int_array(s.points) <> s.max_score)
  ), 'points cover every question and add up';
  select s.* into v_listening from public.exam_blueprint_sections s join public.exam_blueprints b on b.id = s.blueprint_id
    join public.exam_formats f on f.id = b.format_id where f.code = 'topik-i' and s.skill = 'listening' and b.status = 'active' and b.edition = '83–';
  assert v_listening.question_count = 30 and v_listening.duration_seconds = 2400, 'TOPIK I listening: 30 questions, 40 minutes';
  assert v_listening.points = '{4,4,3,3,4,3,3,3,3,4,3,3,4,3,4,4,3,3,3,3,3,3,3,3,3,4,3,4,3,4}'::integer[], 'TOPIK I listening points';
  assert (
    select bool_and(s.question_count = 50 and s.points = array_fill(2, array[50]))
    from public.exam_blueprint_sections s join public.exam_blueprints b on b.id = s.blueprint_id join public.exam_formats f on f.id = b.format_id
    where f.code = 'topik-ii' and b.status = 'active'
  ), 'TOPIK II: 50 questions of 2 points';
end $$;

do $$ begin
  assert (select string_agg(code || ':' || name, ',' order by code) from public.exam_formats where delivery = 'pbt' and active)
    = 'topik-i:TOPIK I (PBT),topik-ii:TOPIK II (PBT)', 'the paper formats are the two levels';
end $$;

select t.expect_error($$update public.exam_blueprint_sections set points = '{4,4}' where skill = 'listening'$$, '23514');
select t.expect_error($$update public.exam_blueprint_sections set points = array_fill(1, array[question_count]) where skill = 'listening'$$, '23514');

-- Authoring ----------------------------------------------------------------------------------------------------------------
--   ...e1 admin   ...e2 teacher A   ...e3 teacher B   media ...c1 ...c2 system audio, ...c3 system picture, ...c4 A's audio

grant execute on function t.expect_error(text, text) to public;
create table t.ids (name text primary key, id uuid not null);
grant all on t.ids to public;
create function t.id(p_name text) returns uuid language sql as $$ select id from t.ids where name = p_name $$;
grant execute on function t.id(text) to public;
create function t.frame(p_code text, p_skill text) returns uuid language sql security definer set search_path = '' as $$
  select b.id from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id join public.exam_blueprint_sections s on s.blueprint_id = b.id
  where f.code = p_code and f.delivery = 'pbt' and s.skill = p_skill and b.status = 'active'
  order by b.effective_from desc, b.version desc limit 1
$$;
grant execute on function t.frame(text, text) to public;
-- A multiple choice question with four text options, the first right; `points` null takes the frame's.
create function t.question(p_exam uuid, p_group uuid, p_points integer default null) returns uuid language sql as $$
  select public.fc_exams_save_question(p_exam, p_group, null, jsonb_build_object(
    'type', 'mcq', 'prompt', '', 'points', p_points, 'correct', 1,
    'options', '[{"body":"a"},{"body":"b"},{"body":"c"},{"body":"d"}]'::jsonb))
$$;
grant execute on function t.question(uuid, uuid, integer) to public;
create function t.points(p_exam uuid) returns text language sql as $$
  select string_agg(q ->> 'points', ',' order by (q ->> 'number')::integer)
  from jsonb_array_elements(public.fc_exams_get_authoring(p_exam) -> 'groups') g cross join lateral jsonb_array_elements(g -> 'questions') q
$$;
grant execute on function t.points(uuid) to public;

-- Rows the authenticated role cannot read itself (row level security without policies).
create function t.grp(p_id uuid) returns public.question_groups language sql security definer set search_path = '' as $$
  select * from public.question_groups where id = p_id
$$;
grant execute on function t.grp(uuid) to public;
create function t.item_position(p_group uuid) returns integer language sql security definer set search_path = '' as $$
  select position from public.exam_items where group_id = p_group
$$;
grant execute on function t.item_position(uuid) to public;
create function t.approved(p_group uuid) returns bigint language sql security definer set search_path = '' as $$
  select count(*) from public.questions where group_id = p_group and status = 'approved'
$$;
grant execute on function t.approved(uuid) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'b@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin'),
  ('00000000-0000-4000-8000-0000000000e2', 'teacher'),
  ('00000000-0000-4000-8000-0000000000e3', 'teacher');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at, owner_user_id) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1.mp3', 'audio', 'audio/mpeg', 1000, 'a.mp3', 'published', now(), null),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c2.mp3', 'audio', 'audio/mpeg', 1000, 'b.mp3', 'published', now(), null),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c3.png', 'image', 'image/png', 1000, '1.png', 'published', now(), null),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000c4.mp3', 'audio', 'audio/mpeg', 1000, 'mine.mp3', 'draft', null, '00000000-0000-4000-8000-0000000000e2');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);

-- Frames are offered to the screen.
do $$
begin
  assert jsonb_array_length(public.fc_exams_list_frames()) = 8, 'eight frames listed (two editions per level and skill)';
  assert (select f ->> 'question_count' from jsonb_array_elements(public.fc_exams_list_frames()) f
          where f ->> 'format_code' = 'topik-i' and f ->> 'skill' = 'listening' and f ->> 'edition' = '83–') = '30', 'a frame names its question count';
end $$;

-- A listening exam needs an audio mode, a reading exam has none.
select t.expect_error($$select public.fc_exams_create_exam('Đọc', 'doc-1', t.frame('topik-i', 'reading'), 'single', false)$$, '23514');
select t.expect_error($$select public.fc_exams_create_exam('Nghe', 'nghe-0', t.frame('topik-i', 'listening'), null, false)$$, '23514');

do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Nghe 1', 'nghe-1', t.frame('topik-i', 'listening'), 'single', false);
  v_a uuid; v_b uuid;
  v_doc uuid := public.fc_exams_create_exam('Đọc 1', 'doc-1', t.frame('topik-i', 'reading'), null, false);
begin
  insert into t.ids values ('exam', v_exam), ('doc', v_doc);
  assert (public.fc_exams_get_authoring(v_exam) -> 'frame' ->> 'question_count') = '30', 'the exam follows its frame';
  assert (public.fc_exams_get_authoring(v_doc) -> 'exam' ->> 'audio_mode') is null, 'a reading exam has no audio mode';

  -- One file for the whole exam: every group, before or after, plays it.
  v_a := public.fc_exams_save_group(v_exam, null, '{"instruction":"※ [1～4]","audio_start_ms":0}');
  perform public.fc_exams_update_exam(v_exam, 'Nghe 1', 'nghe-1', 'single', '00000000-0000-4000-8000-0000000000c1');
  v_b := public.fc_exams_save_group(v_exam, null, '{"instruction":"※ [5～6]","audio_start_ms":61000,"option_columns":2}');
  assert ((t.grp(v_a)).media_id, (t.grp(v_a)).kind, (t.grp(v_b)).media_id, (t.grp(v_b)).kind) = ('00000000-0000-4000-8000-0000000000c1'::uuid, 'audio', '00000000-0000-4000-8000-0000000000c1'::uuid, 'audio'), 'groups play the exam file';
  perform public.fc_exams_update_exam(v_exam, 'Nghe 1', 'nghe-1', 'single', '00000000-0000-4000-8000-0000000000c2');
  assert ((t.grp(v_a)).media_id, (t.grp(v_b)).media_id) = ('00000000-0000-4000-8000-0000000000c2'::uuid, '00000000-0000-4000-8000-0000000000c2'::uuid), 'a new exam file reaches every group';
  assert (t.grp(v_b)).audio_start_ms = 61000, 'a group keeps its start';

  -- Points come from the frame by question number, and follow the numbering after a group goes.
  for i in 1..4 loop perform t.question(v_exam, v_a); end loop;
  perform t.question(v_exam, v_b);
  perform t.question(v_exam, v_b);
  assert t.points(v_exam) = '4,4,3,3,4,3', 'frame points: ' || t.points(v_exam);
  perform public.fc_exams_delete_group(v_exam, v_a);
  assert (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 0 ->> 'first_number') = '1', 'numbering closes up';
  assert t.item_position(v_b) = 1, 'positions close up';
  perform t.question(v_exam, v_b);
  -- The frame's points follow the new numbers (20261117010000_exam_authoring_fixes.sql), and a new question takes those of its own.
  assert t.points(v_exam) = '4,4,3', 'a new question takes the points of its number: ' || t.points(v_exam);
  perform t.question(v_exam, v_b, 5);
  assert t.points(v_exam) = '4,4,3,5', 'given points are kept';
  insert into t.ids values ('b', v_b);
end $$;

-- Groups move one place at a time; nothing moves past either end.
do $$
declare
  v_one uuid := public.fc_exams_save_group(t.id('doc'), null, '{"body":"Bài đọc"}');
  v_two uuid := public.fc_exams_save_group(t.id('doc'), null, '{}');
begin
  assert (t.grp(v_one)).kind = 'passage' and (t.grp(v_two)).kind = 'none', 'a reading group with a text is a passage';
  perform public.fc_exams_move_group(t.id('doc'), v_two, -1);
  assert (t.item_position(v_two), t.item_position(v_one)) = (1, 2), 'moved up';
  perform public.fc_exams_move_group(t.id('doc'), v_two, -1);
  assert t.item_position(v_two) = 1, 'the first group stays first';
end $$;
select t.expect_error($$select public.fc_exams_save_group(t.id('doc'), null, '{"media_id":"00000000-0000-4000-8000-0000000000c1"}')$$, '23514');
select t.expect_error($$select public.fc_exams_save_question(t.id('doc'), t.id('b'), null, '{"type":"mcq","options":[{"body":"a"},{"body":"b"}]}')$$, '42501');

-- A group belongs to one exam.
reset role;
select t.expect_error($$insert into public.exam_items (exam_id, position, group_id) values (t.id('doc'), 1, t.id('b'))$$, '23505');
set local role authenticated;

-- Teachers: their own exams only.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
do $$
declare
  v_mine uuid := public.fc_exams_create_exam('Của tôi', 'cua-toi', t.frame('topik-i', 'listening'), 'per_group', true);
  v_group uuid;
begin
  insert into t.ids values ('mine', v_mine);
  v_group := public.fc_exams_save_group(v_mine, null, '{"media_id":"00000000-0000-4000-8000-0000000000c4"}');
  perform t.question(v_mine, v_group);
  assert (t.grp(v_group)).owner_user_id = '00000000-0000-4000-8000-0000000000e2', 'the group takes the exam owner';
  assert t.approved(v_group) = 1, 'questions are approved at once';
end $$;
select t.expect_error($$select public.fc_exams_save_group(t.id('exam'), null, '{}')$$, '42501');
select t.expect_error($$select public.fc_exams_create_exam('Hệ thống', 'he-thong', t.frame('topik-i', 'reading'), null, false)$$, '42501');
select t.expect_error($$select public.fc_exams_save_group(t.id('mine'), null, '{"media_id":"00000000-0000-4000-8000-0000000000c1"}')$$, '23503');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e3', true);
select t.expect_error($$select public.fc_exams_save_group(t.id('mine'), null, '{}')$$, '42501');
select t.expect_error($$select public.fc_exams_get_authoring(t.id('mine'))$$, '42501');

-- Check and snapshot ---------------------------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Đủ', 'du-1', t.frame('topik-i', 'listening'), 'single', false);
  v_pictures uuid; v_texts uuid; v_last uuid;
begin
  insert into t.ids values ('full', v_exam);
  perform public.fc_exams_update_exam(v_exam, 'Đủ', 'du-1', 'single', '00000000-0000-4000-8000-0000000000c1');
  v_pictures := public.fc_exams_save_group(v_exam, null, '{"instruction":"※ [1～4]","audio_start_ms":0,"option_kind":"image_text","option_columns":2}');
  for i in 1..4 loop
    perform public.fc_exams_save_question(v_exam, v_pictures, null, jsonb_build_object('type', 'mcq', 'prompt', '', 'correct', 2, 'options', jsonb_build_array(
      jsonb_build_object('body', 'a', 'media_id', '00000000-0000-4000-8000-0000000000c3'), jsonb_build_object('body', 'b', 'media_id', '00000000-0000-4000-8000-0000000000c3'),
      jsonb_build_object('body', 'c', 'media_id', '00000000-0000-4000-8000-0000000000c3'), jsonb_build_object('body', 'd', 'media_id', '00000000-0000-4000-8000-0000000000c3'))));
  end loop;
  insert into t.ids values ('pictures', v_pictures);
  -- No start in the shared file yet.
  v_texts := public.fc_exams_save_group(v_exam, null, '{"instruction":"※ [5～30]"}');
  insert into t.ids values ('texts', v_texts);
  for i in 5..29 loop perform t.question(v_exam, v_texts); end loop;
  -- The last question has no answer yet.
  v_last := public.fc_exams_save_question(v_exam, v_texts, null, '{"type":"mcq","prompt":"30?","options":[{"body":"a"},{"body":"b"},{"body":"c"},{"body":"d"}]}');
  insert into t.ids values ('last', v_last);
end $$;

reset role;
do $$
declare
  v_check jsonb := public.fc_exams_check_exam(t.id('full'));
  v_codes text := (select string_agg(i ->> 'code', ',' order by i ->> 'code') from jsonb_array_elements(v_check -> 'issues') i);
begin
  assert not (v_check ->> 'ready')::boolean, 'not ready yet';
  -- The text group has no start in the exam file: optional, the file plays as one recording.
  assert v_codes = 'answer_missing', 'issues: ' || v_codes;
  assert v_check -> 'issues' @> '[{"code":"answer_missing","position":2,"number":30}]', 'the question without an answer: ' || (v_check ->> 'issues');
  assert not (v_check ? 'points_source'), 'no points source any more';
end $$;

-- A picture group whose option lost its picture.
set local role authenticated;
select public.fc_exams_save_group(t.id('full'), t.id('texts'), '{"instruction":"※ [5～30]","audio_start_ms":30000}');
select public.fc_exams_save_question(t.id('full'), t.id('texts'), t.id('last'), '{"type":"mcq","prompt":"30?","correct":3,"options":[{"body":"a"},{"body":"b"},{"body":"c"},{"body":"d"}]}');
select public.fc_exams_save_group(t.id('full'), t.id('pictures'), '{"instruction":"※ [1～4]","audio_start_ms":0,"option_kind":"image","option_columns":2}');
select public.fc_exams_save_question(t.id('full'), t.id('pictures'),
  (select (public.fc_exams_get_authoring(t.id('full')) -> 'groups' -> 0 -> 'questions' -> 2 ->> 'id')::uuid),
  '{"type":"mcq","prompt":"","correct":1,"options":[{"body":"a","media_id":"00000000-0000-4000-8000-0000000000c3"},{"body":"b"},{"body":"c","media_id":"00000000-0000-4000-8000-0000000000c3"},{"body":"d","media_id":"00000000-0000-4000-8000-0000000000c3"}]}');
reset role;
do $$
declare
  v_check jsonb := public.fc_exams_check_exam(t.id('full'));
begin
  assert (select string_agg(i ->> 'code', ',') from jsonb_array_elements(v_check -> 'issues') i) = 'option_image_missing', 'issues: ' || (v_check ->> 'issues');
  assert v_check -> 'issues' @> '[{"code":"option_image_missing","position":1,"number":3}]', 'the option without a picture';
end $$;

set local role authenticated;
select public.fc_exams_save_group(t.id('full'), t.id('pictures'), '{"instruction":"※ [1～4]","audio_start_ms":0,"option_kind":"image_text","option_columns":2}');
select public.fc_exams_save_question(t.id('full'), t.id('pictures'),
  (select (public.fc_exams_get_authoring(t.id('full')) -> 'groups' -> 0 -> 'questions' -> 2 ->> 'id')::uuid),
  '{"type":"mcq","prompt":"","correct":1,"options":[{"body":"a","media_id":"00000000-0000-4000-8000-0000000000c3"},{"body":"b","media_id":"00000000-0000-4000-8000-0000000000c3"},{"body":"c","media_id":"00000000-0000-4000-8000-0000000000c3"},{"body":"d","media_id":"00000000-0000-4000-8000-0000000000c3"}]}');
reset role;
do $$
declare
  v_check jsonb := public.fc_exams_check_exam(t.id('full'));
  v_built jsonb := public.fc_exams_build_snapshot(t.id('full'));
  v_group jsonb := v_built -> 'snapshot' -> 'groups' -> 0;
begin
  assert (v_check ->> 'ready')::boolean, 'ready: ' || (v_check ->> 'issues');
  assert v_group -> 'format' = '{"code":"exam","option_style":"image","prompt_mode":"shown","option_kind":"image_text"}', 'group format: ' || (v_group ->> 'format');
  assert v_group ->> 'instruction' = '※ [1～4]', 'instruction';
  assert (v_group -> 'questions' -> 0 ->> 'option_columns') = '2', 'columns of the group';
  assert (v_group -> 'questions' -> 0 -> 'stem_boxes') = '[]', 'stem boxes';
  assert (v_built -> 'snapshot' -> 'groups' -> 1 -> 'format' ->> 'option_style') = 'text', 'a text group';
  assert (v_built -> 'keys' -> 'q1' ->> 'points') = '4' and (v_built -> 'keys' -> 'q3' ->> 'points') = '3', 'keys carry the points of the question';
  assert (v_group ->> 'audio_start_ms') = '0', 'the group starts in the shared file';
end $$;

-- An audio group without a file (one file per group).
set local role authenticated;
do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Mỗi nhóm', 'moi-nhom', t.frame('topik-i', 'listening'), 'per_group', false);
  v_group uuid := public.fc_exams_save_group(v_exam, null, '{}');
begin
  perform t.question(v_exam, v_group);
  insert into t.ids values ('per_group', v_exam);
end $$;
reset role;
do $$
begin
  assert public.fc_exams_check_exam(t.id('per_group')) -> 'issues' @> '[{"code":"audio_missing","position":1}]', 'audio missing';
end $$;
set local role authenticated;

-- A ready exam publishes into a version whose snapshot keeps the layout; deleting a question it points at retires it.
do $$
declare
  v_version uuid := public.fc_exams_publish_exam(t.id('full'));
begin
  insert into t.ids values ('version', v_version);
end $$;
reset role;
do $$
begin
  assert (select status from public.exams where id = t.id('full')) = 'published', 'published';
  assert (select snapshot -> 'groups' -> 0 -> 'format' ->> 'option_kind' from public.exam_versions where id = t.id('version')) = 'image_text', 'the version keeps the layout';
  assert (select count(*) from public.exam_version_index where version_id = t.id('version')) = 30, 'thirty questions indexed';
end $$;
set local role authenticated;
select public.fc_exams_reopen_exam(t.id('full'));
do $$
begin
  perform public.fc_exams_delete_question(t.id('full'), t.id('last'));
  perform public.fc_exams_delete_group(t.id('full'), t.id('pictures'));
  assert jsonb_array_length(public.fc_exams_get_authoring(t.id('full')) -> 'groups') = 1, 'the group left the exam';
  assert (public.fc_exams_get_authoring(t.id('full')) -> 'groups' -> 0 ->> 'first_number') = '1', 'numbering closes up';
  assert jsonb_array_length(public.fc_exams_get_authoring(t.id('full')) -> 'groups' -> 0 -> 'questions') = 25, 'the retired question is gone from the screen';
end $$;
reset role;
do $$
begin
  assert (select status from public.questions where id = t.id('last')) = 'retired', 'a published question is retired, not deleted';
  assert (select count(*) from public.questions where group_id = t.id('pictures') and status = 'retired') = 4, 'the detached group keeps its questions retired';
end $$;
set local role authenticated;

-- A published exam is not edited.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
reset role;
update public.exams set status = 'published' where id = t.id('exam');
set local role authenticated;
select t.expect_error($$select t.question(t.id('exam'), t.id('b'))$$, '23514');
select t.expect_error($$select public.fc_exams_delete_group(t.id('exam'), t.id('b'))$$, '23514');

rollback;
select 'exam-authoring: ok' as result;
