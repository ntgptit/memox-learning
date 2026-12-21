-- Fixes to authoring in place (20261117010000_exam_authoring_fixes.sql), run by scripts/test-db.sh: placing a group anywhere,
-- blank questions and options, the whole answer key at once.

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
create function t.question(p_exam uuid, p_group uuid, p_points integer default null) returns uuid language sql as $$
  select public.fc_exams_save_question(p_exam, p_group, null, jsonb_build_object(
    'type', 'mcq', 'prompt', '', 'points', p_points,
    'options', '[{"body":"a"},{"body":"b"},{"body":"c"},{"body":"d"}]'::jsonb))
$$;
grant execute on function t.question(uuid, uuid, integer) to public;
-- The groups in order, each as "instruction:first number:points of its questions".
create function t.layout(p_exam uuid) returns text language sql as $$
  select string_agg(g ->> 'instruction' || ':' || (g ->> 'first_number') || ':' ||
      coalesce((select string_agg(q ->> 'points', ',' order by (q ->> 'number')::integer) from jsonb_array_elements(g -> 'questions') q), ''),
    ' ' order by (g ->> 'position')::integer)
  from jsonb_array_elements(public.fc_exams_get_authoring(p_exam) -> 'groups') g
$$;
grant execute on function t.layout(uuid) to public;
create function t.audits(p_action text) returns bigint language sql security definer set search_path = '' as $$
  select count(*) from public.admin_audit_logs where action = p_action
$$;
grant execute on function t.audits(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'b@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin'),
  ('00000000-0000-4000-8000-0000000000e2', 'teacher'),
  ('00000000-0000-4000-8000-0000000000e3', 'teacher');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);

-- Placing groups ---------------------------------------------------------------------------------------------------------------
-- The owner's case: [15～16] entered first took questions 1–2 (frame points 4,4); groups for 1–2 and 3–4 go above it.
do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Nghe', 'nghe-1', t.frame('topik-i', 'listening'), 'per_group', false);
  v_late uuid := public.fc_exams_save_group(v_exam, null, '{"instruction":"15"}');
  v_first uuid; v_second uuid; v_last uuid;
begin
  insert into t.ids values ('exam', v_exam), ('late', v_late);
  perform t.question(v_exam, v_late);
  perform t.question(v_exam, v_late, 9);
  assert t.layout(v_exam) = '15:1:4,9', t.layout(v_exam);

  v_first := public.fc_exams_save_group_at(v_exam, 1, '{"instruction":"1"}');
  assert t.layout(v_exam) = '1:1: 15:1:4,9', 'a new group at the top: ' || t.layout(v_exam);
  perform t.question(v_exam, v_first);
  perform t.question(v_exam, v_first);
  -- The frame's points follow the new numbers (4,4 → 3,3 for questions 3–4); points set by hand stay.
  assert t.layout(v_exam) = '1:1:4,4 15:3:3,9', 'later questions take the points of their new numbers: ' || t.layout(v_exam);

  v_second := public.fc_exams_save_group_at(v_exam, 2, '{"instruction":"3"}');
  assert t.layout(v_exam) = '1:1:4,4 3:3: 15:3:3,9', 'a group between two: ' || t.layout(v_exam);

  -- Placing an existing group, and one place at a time through the same code.
  perform public.fc_exams_place_group(v_exam, v_late, 1);
  assert t.layout(v_exam) = '15:1:4,9 1:3:3,3 3:5:', 'placed first: ' || t.layout(v_exam);
  perform public.fc_exams_move_group(v_exam, v_late, 1);
  perform public.fc_exams_move_group(v_exam, v_late, 1);
  perform public.fc_exams_move_group(v_exam, v_late, 1);
  assert t.layout(v_exam) = '1:1:4,4 3:3: 15:3:3,9', 'moved down to the end and no further: ' || t.layout(v_exam);
  assert (select string_agg(g ->> 'position', ',' order by (g ->> 'position')::integer) from jsonb_array_elements(public.fc_exams_get_authoring(v_exam) -> 'groups') g) = '1,2,3', 'positions 1..n';
  v_last := public.fc_exams_save_group_at(v_exam, 4, '{"instruction":"end"}');
  assert t.layout(v_exam) like '% end:5:', 'at the end: ' || t.layout(v_exam);
end $$;
select t.expect_error($$select public.fc_exams_place_group(t.id('exam'), t.id('late'), 0)$$, '22023');
select t.expect_error($$select public.fc_exams_place_group(t.id('exam'), t.id('late'), 5)$$, '22023');
select t.expect_error($$select public.fc_exams_save_group_at(t.id('exam'), 6, '{}')$$, '22023');


-- Blank questions -----------------------------------------------------------------------------------------------------------

do $$
declare
  v_added integer := public.fc_exams_add_blank_questions(t.id('exam'), t.id('late'), 2, 4);
  v_group jsonb := (select g from jsonb_array_elements(public.fc_exams_get_authoring(t.id('exam')) -> 'groups') g where (g ->> 'id')::uuid = t.id('late'));
begin
  assert v_added = 2, 'two added';
  assert jsonb_array_length(v_group -> 'questions') = 4, 'appended to the group';
  assert v_group -> 'questions' -> 2 -> 'options' = '[{"body":"","media":null},{"body":"","media":null},{"body":"","media":null},{"body":"","media":null}]', 'blank options: ' || (v_group -> 'questions' -> 2 ->> 'options');
  assert (v_group -> 'questions' -> 2 ->> 'points') = '4' and (v_group -> 'questions' -> 3 ->> 'points') = '3', 'the frame''s points of questions 5 and 6';
end $$;
select t.expect_error($$select public.fc_exams_add_blank_questions(t.id('exam'), t.id('late'), 0, 4)$$, '22023');
select t.expect_error($$select public.fc_exams_add_blank_questions(t.id('exam'), t.id('late'), 31, 4)$$, '22023');
select t.expect_error($$select public.fc_exams_add_blank_questions(t.id('exam'), t.id('late'), 1, 1)$$, '23514');
-- Still no longer than 500.
select t.expect_error($$select public.fc_exams_save_question(t.id('exam'), t.id('late'), null, jsonb_build_object('type', 'mcq', 'options', jsonb_build_array(jsonb_build_object('body', repeat('x', 501)), jsonb_build_object('body', ''))))$$, '23514');

reset role;
do $$
declare
  v_issues jsonb := public.fc_exams_check_exam(t.id('exam')) -> 'issues';
begin
  assert v_issues @> '[{"code":"option_missing","position":3,"number":5},{"code":"option_missing","position":3,"number":6}]', 'blank options block publishing: ' || v_issues;
  assert not v_issues @> '[{"code":"option_missing","number":3}]', 'options with text are not missing';
end $$;
set local role authenticated;

-- The answer key ------------------------------------------------------------------------------------------------------------

do $$
declare
  v_audits bigint := t.audits('exam.answers_set');
begin
  assert public.fc_exams_set_answers(t.id('exam'), '[{"number":1,"correct":2},{"number":3,"correct":4},{"number":5,"correct":1}]') = 3, 'three set';
  assert (select string_agg(coalesce(q ->> 'correct', '-'), ',' order by (q ->> 'number')::integer)
          from jsonb_array_elements(public.fc_exams_get_authoring(t.id('exam')) -> 'groups') g cross join lateral jsonb_array_elements(g -> 'questions') q)
    = '2,-,4,-,1,-', 'the key reached its questions';
  assert t.audits('exam.answers_set') = v_audits + 1, 'audited for a system exam';
end $$;
-- All or nothing.
select t.expect_error($$select public.fc_exams_set_answers(t.id('exam'), '[{"number":2,"correct":1},{"number":99,"correct":1}]')$$, '22023');
select t.expect_error($$select public.fc_exams_set_answers(t.id('exam'), '[{"number":2,"correct":5}]')$$, '23514');
select t.expect_error($$select public.fc_exams_set_answers(t.id('exam'), '[{"number":2,"correct":0}]')$$, '23514');
select t.expect_error($$select public.fc_exams_set_answers(t.id('exam'), '[{"number":2,"correct":1},{"number":2,"correct":3}]')$$, '22023');
select t.expect_error($$select public.fc_exams_set_answers(t.id('exam'), '{"2":1}')$$, '22023');
do $$ begin
  assert (select q ->> 'correct' from jsonb_array_elements(public.fc_exams_get_authoring(t.id('exam')) -> 'groups') g cross join lateral jsonb_array_elements(g -> 'questions') q where q ->> 'number' = '2') is null, 'a refused key changes nothing';
end $$;
-- A fill question takes no option position.
do $$
declare
  v_fill uuid := public.fc_exams_save_question(t.id('exam'), t.id('late'), null, '{"type":"fill","prompt":"?","options":[]}');
begin
  perform t.expect_error(format($f$select public.fc_exams_set_answers(%L, '[{"number":7,"correct":1}]')$f$, t.id('exam')), '23514');
  perform public.fc_exams_delete_question(t.id('exam'), v_fill);
end $$;

-- Rights: another teacher and a published exam -------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', true);
do $$
declare
  v_mine uuid := public.fc_exams_create_exam('Của tôi', 'cua-toi', t.frame('topik-i', 'reading'), null, true);
  v_group uuid := public.fc_exams_save_group(v_mine, null, '{}');
begin
  insert into t.ids values ('mine', v_mine), ('mine_group', v_group);
  perform public.fc_exams_add_blank_questions(v_mine, v_group, 1, 4);
  -- TOPIK I reading: the paper numbers its first question 31
  assert public.fc_exams_set_answers(v_mine, '[{"number":31,"correct":3}]') = 1, 'a teacher sets their own key';
end $$;
select t.expect_error($$select public.fc_exams_set_answers(t.id('exam'), '[{"number":1,"correct":1}]')$$, '42501');
select t.expect_error($$select public.fc_exams_place_group(t.id('exam'), t.id('late'), 1)$$, '42501');
select t.expect_error($$select public.fc_exams_save_group_at(t.id('exam'), 1, '{}')$$, '42501');
select t.expect_error($$select public.fc_exams_add_blank_questions(t.id('exam'), t.id('late'), 1, 4)$$, '42501');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e3', true);
select t.expect_error($$select public.fc_exams_set_answers(t.id('mine'), '[{"number":1,"correct":1}]')$$, '42501');
select t.expect_error($$select public.fc_exams_add_blank_questions(t.id('mine'), t.id('mine_group'), 1, 4)$$, '42501');

reset role;
update public.exams set status = 'published' where id = t.id('exam');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', true);
select t.expect_error($$select public.fc_exams_place_group(t.id('exam'), t.id('late'), 1)$$, '23514');
select t.expect_error($$select public.fc_exams_set_answers(t.id('exam'), '[{"number":1,"correct":1}]')$$, '23514');

-- Not for anonymous callers.
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'public.fc_exams_place_group(uuid, uuid, integer)', 'execute'), 'anon cannot place';
  assert not has_function_privilege('anon', 'public.fc_exams_set_answers(uuid, jsonb)', 'execute'), 'anon cannot set answers';
  assert not has_function_privilege('anon', 'public.fc_exams_add_blank_questions(uuid, uuid, integer, integer)', 'execute'), 'anon cannot add questions';
  assert not has_function_privilege('authenticated', 'public.fc_exams_check_exam(uuid)', 'execute'), 'the check stays internal';
  assert not has_function_privilege('authenticated', 'public.fc_exams_save_question_base(uuid, uuid, uuid, jsonb)', 'execute'), 'the base writer stays internal';
end $$;

rollback;
select 'exam-authoring-fixes: ok' as result;
