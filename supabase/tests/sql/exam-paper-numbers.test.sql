-- Paper numbers, <보기> and per-question content of template groups (migrations 20261203110200..110500), run by scripts/test-db.sh:
--  - a section numbers its questions from its first_number (TOPIK I reading 31..70) in what authors and learners read;
--  - a template with <보기> asks for it before publishing (example_missing);
--  - a template group may say per question whether it is a picture or a text (question_contents).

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
-- The newest active paper blueprint of a level and a skill.
create function t.frame(p_code text, p_skill text) returns uuid language sql security definer set search_path = '' as $$
  select b.id from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id join public.exam_blueprint_sections s on s.blueprint_id = b.id
  where f.code = p_code and f.delivery = 'pbt' and s.skill = p_skill and b.status = 'active' order by b.effective_from desc, b.version desc limit 1
$$;
grant execute on function t.frame(text, text) to public;
create function t.group_at(p_exam uuid, p_position integer) returns uuid language sql security definer set search_path = '' as $$
  select group_id from public.exam_items where exam_id = p_exam and position = p_position
$$;
grant execute on function t.group_at(uuid, integer) to public;
create function t.issues_of(p_exam uuid) returns jsonb language sql security definer set search_path = '' as $$
  select public.fc_exams_check_exam(p_exam) -> 'issues'
$$;
grant execute on function t.issues_of(uuid) to public;
create function t.correct_of(p_group uuid) returns jsonb language sql security definer set search_path = '' as $$
  select k.correct from public.questions q join public.question_answer_keys k on k.question_id = q.id where q.group_id = p_group order by q.position limit 1
$$;
grant execute on function t.correct_of(uuid) to public;

-- The paper's first numbers --------------------------------------------------------------------------------------------------------

do $$
begin
  assert (
    select string_agg(f.code || ':' || s.skill || ':' || s.first_number, ',' order by f.code, s.skill)
    from public.exam_blueprint_sections s join public.exam_blueprints b on b.id = s.blueprint_id join public.exam_formats f on f.id = b.format_id
    where f.delivery = 'pbt' and b.version <= 2
  ) = 'topik-i:listening:1,topik-i:reading:31,topik-ii:listening:1,topik-ii:reading:1', 'only TOPIK I reading goes on from listening';
end $$;
select t.expect_error($$update public.exam_blueprint_sections set first_number = 0$$, '23514');

-- Per-question content: one entry per question, text or image.
select t.expect_error($$update public.exam_blueprint_groups set question_contents = array['image'] where question_count = 2$$, '23514');
select t.expect_error($$update public.exam_blueprint_groups set question_contents = array['image', 'audio'] where question_count = 2$$, '23514');

-- One template group of TOPIK I reading (40~42) says per question: a picture, a text, a picture.
update public.exam_blueprint_groups g set question_contents = array['image', 'text', 'image']
from public.exam_blueprint_sections s
where g.section_id = s.id and s.blueprint_id = t.frame('topik-i', 'reading') and g.label = '40~42' and g.active;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'admin');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f1', true);

-- An author reads the paper's numbers --------------------------------------------------------------------------------------------

do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Đọc I', null, t.frame('topik-i', 'reading'), null, false);
  v_authoring jsonb;
  v_issues jsonb;
begin
  perform public.fc_exams_apply_group_templates(v_exam);
  v_authoring := public.fc_exams_get_authoring(v_exam);
  assert (v_authoring -> 'frame' ->> 'first_number')::int = 31, 'the frame says where the paper starts';
  assert (v_authoring -> 'groups' -> 0 ->> 'first_number')::int = 31 and (v_authoring -> 'groups' -> 0 -> 'questions' -> 0 ->> 'number')::int = 31, 'the first question is 31';
  assert (v_authoring -> 'groups' -> 15 -> 'questions' -> 1 ->> 'number')::int = 70, 'the last is 70';
  assert (v_authoring -> 'groups' -> 1 ->> 'first_number')::int = 34, 'the second group starts at 34';
  assert (v_authoring -> 'groups' -> 0 -> 'questions' -> 0 ->> 'points')::int = 2, 'points still follow the place in the section';
  -- the template's flags and lead-in reach the screen
  assert (v_authoring -> 'groups' -> 0 -> 'template' ->> 'has_example')::boolean and not (v_authoring -> 'groups' -> 2 -> 'template' ->> 'has_example')::boolean, 'has_example';
  assert v_authoring -> 'groups' -> 2 -> 'template' -> 'question_contents' = '["image", "text", "image"]'::jsonb
     and v_authoring -> 'groups' -> 0 -> 'template' -> 'question_contents' = 'null'::jsonb, 'question_contents';
  assert v_authoring -> 'groups' -> 0 -> 'template' ->> 'instruction' like '※ [31～33]%', 'the template''s lead-in, to go back to';

  v_issues := t.issues_of(v_exam);
  assert v_issues @> '[{"code": "answer_missing", "number": 31}]'::jsonb and not (v_issues @> '[{"code": "answer_missing", "number": 1}]'::jsonb), 'issues name the paper''s numbers';
  assert v_issues @> '[{"code": "example_missing", "position": 1}, {"code": "example_missing", "position": 2}]'::jsonb, 'the groups with <보기> ask for it';
  assert not (v_issues @> '[{"code": "example_missing", "position": 3}]'::jsonb), 'a group without <보기> does not';
  assert v_issues @> '[{"code": "question_image_missing", "number": 40}, {"code": "question_image_missing", "number": 42}]'::jsonb, 'the picture questions of 40~42 need a picture';
  assert v_issues @> '[{"code": "prompt_missing", "number": 41}]'::jsonb and not (v_issues @> '[{"code": "question_image_missing", "number": 41}]'::jsonb), '41 is a text';

  perform public.fc_exams_save_group(v_exam, t.group_at(v_exam, 1), '{"example": {"stem": "가: 무엇?", "options": ["a", "b", "c", "d"], "answer": 1}}'::jsonb);
  assert not (t.issues_of(v_exam) @> '[{"code": "example_missing", "position": 1}]'::jsonb), 'a written <보기> answers the check';

  -- an answer key is pasted with the paper's numbers
  assert public.fc_exams_set_answers(v_exam, '[{"number": 31, "correct": 3}]'::jsonb) = 1, 'question 31 takes its answer';
  assert t.correct_of(t.group_at(v_exam, 1)) = '3'::jsonb, 'on the first question';
  perform t.expect_error(format($q$select public.fc_exams_set_answers(%L, '[{"number": 1, "correct": 1}]'::jsonb)$q$, v_exam), '22023');
end $$;

-- TOPIK II numbers as before.
do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Đọc II', null, t.frame('topik-ii', 'reading'), null, false);
begin
  perform public.fc_exams_apply_group_templates(v_exam);
  assert (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 0 -> 'questions' -> 0 ->> 'number')::int = 1, 'TOPIK II reading starts at 1';
end $$;

reset role;

-- A published version numbers as its paper -------------------------------------------------------------------------------------------

do $$
declare
  v_new jsonb := '{"sections": [{"skill": "reading", "first_number": 31}],
    "groups": [{"ref": "g1", "skill": "reading", "questions": [{"ref": "q1"}, {"ref": "q2"}]}, {"ref": "g2", "skill": "reading", "questions": [{"ref": "q3"}]}]}';
  v_both jsonb := '{"sections": [{"skill": "listening", "first_number": 1}, {"skill": "reading", "first_number": 31}]}';
  v_old jsonb := '{"sections": [{"skill": "reading"}], "groups": [{"ref": "g1", "skill": "reading", "questions": [{"ref": "q1"}, {"ref": "q2"}]}]}';
begin
  assert public.fc_exams_get_paper_number(v_new, 1) = 31 and public.fc_exams_get_paper_number(v_new, 3) = 33, 'from the section''s first number';
  assert public.fc_exams_get_paper_number(v_both, 31) = 31, 'listening and reading in one exam run on from 1';
  assert public.fc_exams_get_paper_number(v_old, 2) = 2, 'a version published before counts from 1';
  assert (select string_agg(q ->> 'number', ',') from jsonb_array_elements(public.fc_exams_list_scope_groups(v_new, 'reading')) g, jsonb_array_elements(g -> 'questions') q) = '31,32,33',
    'the attempt payload numbers 31..';
  assert (select string_agg(q ->> 'number', ',') from jsonb_array_elements(public.fc_exams_list_scope_groups(v_old, null)) g, jsonb_array_elements(g -> 'questions') q) = '1,2',
    'an old version as before';
end $$;

rollback;
select 'exam-paper-numbers: ok' as result;
