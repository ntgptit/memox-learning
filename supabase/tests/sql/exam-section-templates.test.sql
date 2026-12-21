-- Admin saves the structure of the template groups of one section at once (docs/plans/2026-12-12-admin-exam-catalogue-design.md §6.3,
-- exam-creation-from-templates.md §9.8, Q19b, Q26), run by scripts/test-db.sh.
--   ...a1 admin   ...a2 editor
-- The seeded frame is found by format code, delivery, skill and edition, never by id.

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
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
create function t.val(p_sql text) returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  execute p_sql into v;
  return v;
end;
$$;
-- The active groups of a section as "label/first/count" in order, and the id of the nth one.
create function t.shape(p_section uuid) returns text language sql stable security definer set search_path = '' as $$
  select string_agg(label || '/' || first_question || '/' || question_count, ',' order by position) from public.exam_blueprint_groups where section_id = p_section and active
$$;
create function t.group_id(p_section uuid, p_nth integer) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.exam_blueprint_groups where section_id = p_section and active order by position offset p_nth - 1 limit 1
$$;
create function t.item(p_id uuid, p_label text, p_count integer) returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object('id', p_id, 'label', p_label, 'question_count', p_count, 'has_passage', false, 'question_content', 'text'))
$$;
-- The groups of the seeded section as items, unchanged.
create function t.items(p_section uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_agg(jsonb_build_object('id', id, 'label', label, 'question_count', question_count, 'has_passage', has_passage, 'question_content', question_content) order by position)
  from public.exam_blueprint_groups where section_id = p_section and active
$$;
grant execute on all functions in schema t to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor');

create table t.kept (name text primary key, id uuid);
grant all on table t.kept to public;
insert into t.kept
select 'seed', s.id from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id join public.exam_blueprint_sections s on s.blueprint_id = b.id
where f.code = 'topik-ii' and f.delivery = 'pbt' and s.skill = 'reading' and b.edition = '83–' and b.status = 'active';
insert into t.kept
select 'seed-frame', blueprint_id from public.exam_blueprint_sections where id = (select id from t.kept where name = 'seed');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a1');
-- A draft exam made from the seeded template (its groups now use the template rows), and a draft frame of 10 questions with no group.
insert into t.kept select 'exam', public.fc_exams_create_exam('Đề nháp', null, (select id from t.kept where name = 'seed-frame'), null, false);
select public.fc_exams_apply_group_templates((select id from t.kept where name = 'exam'));
insert into t.kept select 'draft-frame', public.fc_exams_save_frame(null, jsonb_build_object('format_id', t.val($s$select id from public.exam_formats where code = 'topik-ii' and delivery = 'pbt'$s$),
  'skill', 'reading', 'edition', 'P4', 'question_count', 10, 'duration_seconds', 600, 'max_score', 20, 'first_number', 1,
  'bands', jsonb_build_array(jsonb_build_object('level', 0, 'min_total', 0))));
insert into t.kept select 'draft', t.val(format($s$select id from public.exam_blueprint_sections where blueprint_id = %L$s$, (select id from t.kept where name = 'draft-frame')))::uuid;

-- 1. Only an admin saves; an unknown section is refused.
select t.as_user('00000000-0000-4000-8000-0000000000a2');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(null, '1~10', 10)))$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select t.expect_error($q$select public.fc_exams_save_section_templates('00000000-0000-4000-8000-0000000000ff', jsonb_build_array(t.item(null, '1~10', 10)))$q$, '23503');

-- 2. New groups follow each other from question 1 and add up to the section.
do $$
declare v_section uuid := (select id from t.kept where name = 'draft');
begin
  assert public.fc_exams_save_section_templates(v_section, jsonb_build_array(t.item(null, '1~4', 4), t.item(null, '5~10', 6))) = 2, 'two groups';
  assert t.shape(v_section) = '1~4/1/4,5~10/5/6', 'ranges from the order and the counts';
  assert t.val($s$select count(*) from public.admin_audit_logs where action = 'exam.section_templates_saved'$s$) = '1', 'audited';
  assert public.fc_exams_save_section_templates(v_section, jsonb_build_array(t.item(t.group_id(v_section, 1), '1~4', 4), t.item(t.group_id(v_section, 2), ' 5~10 ', 6))) = 2, 'saved again';
  assert t.val($s$select count(*) from public.admin_audit_logs where action = 'exam.section_templates_saved'$s$) = '1', 'nothing changed, nothing audited';
end $$;

-- 3. A wrong list changes nothing.
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(null, '1~4', 4), t.item(null, '5~9', 5)))$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), '[]')$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(null, 'A', 4), t.item(null, ' a ', 6)))$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(null, 'A', 0), t.item(null, 'B', 10)))$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(null, repeat('x', 41), 10)))$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(t.group_id((select id from t.kept where name = 'seed'), 1), 'A', 10)))$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(t.group_id((select id from t.kept where name = 'draft'), 1), 'A', 4), t.item(t.group_id((select id from t.kept where name = 'draft'), 1), 'B', 6)))$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'draft'), jsonb_build_array(t.item(null, '1~10', 10) || '{"question_content": "audio"}'))$q$, '22023');
do $$ begin
  assert t.shape((select id from t.kept where name = 'draft')) = '1~4/1/4,5~10/5/6', 'unchanged';
end $$;

-- 4. Groups no exam uses change in place: merging two keeps the first row and deletes the other.
do $$
declare
  v_section uuid := (select id from t.kept where name = 'draft');
  v_first uuid := t.group_id(v_section, 1);
  v_second uuid := t.group_id(v_section, 2);
begin
  perform public.fc_exams_save_section_templates(v_section, jsonb_build_array(t.item(v_first, '1~10', 10) || '{"has_passage": true}'));
  assert t.group_id(v_section, 1) = v_first and t.shape(v_section) = '1~10/1/10', 'the same row, changed';
  assert t.val(format($s$select has_passage::text from public.exam_blueprint_groups where id = %L$s$, v_first)) = 'true', 'its flag changed';
  assert t.val(format($s$select count(*) from public.exam_blueprint_groups where id = %L$s$, v_second)) = '0', 'the merged-away row is gone';
end $$;

-- 5. Groups an exam uses: moving them keeps the rows; a change of count or flag makes a new row with a new name, the exam keeps the old one (Q26).
do $$
declare
  v_section uuid := (select id from t.kept where name = 'seed');
  v_items jsonb := t.items((select id from t.kept where name = 'seed'));
  v_first uuid := t.group_id(v_section, 1);
  v_second uuid := t.group_id(v_section, 2);
  v_rows text := t.val(format($s$select count(*) from public.exam_blueprint_groups where section_id = %L$s$, v_section));
  v_swapped jsonb;
begin
  assert (v_items -> 0 ->> 'question_count') = (v_items -> 1 ->> 'question_count'), 'the first two groups have the same count';
  v_swapped := jsonb_set(jsonb_set(v_items, '{0}', v_items -> 1), '{1}', v_items -> 0);
  perform public.fc_exams_save_section_templates(v_section, v_swapped);
  assert t.group_id(v_section, 1) = v_second and t.group_id(v_section, 2) = v_first, 'the order changed';
  assert t.val(format($s$select count(*) from public.exam_blueprint_groups where section_id = %L$s$, v_section)) = v_rows, 'no new row';
  assert t.val(format($s$select first_question from public.exam_blueprint_groups where id = %L$s$, v_first))::int > 1, 'its range follows its place';
  perform public.fc_exams_save_section_templates(v_section, v_items);
end $$;
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'seed'),
  jsonb_set(jsonb_set(t.items((select id from t.kept where name = 'seed')), '{0,question_count}', '3'), '{1,question_count}', '1'))$q$, '23514');
do $$
declare
  v_section uuid := (select id from t.kept where name = 'seed');
  v_first uuid := t.group_id(v_section, 1);
  v_second uuid := t.group_id(v_section, 2);
  v_items jsonb := t.items((select id from t.kept where name = 'seed'));
  v_exam uuid := (select id from t.kept where name = 'exam');
  v_used_count text := t.val(format($s$select question_count from public.exam_blueprint_groups where id = %L$s$, v_first));
begin
  v_items := jsonb_set(jsonb_set(v_items, '{0}', (v_items -> 0) || '{"label": "P4 đầu", "question_count": 3}'), '{1}', (v_items -> 1) || '{"label": "P4 sau", "question_count": 1}');
  perform public.fc_exams_save_section_templates(v_section, v_items);
  assert t.val(format($s$select active::text || '|' || question_count from public.exam_blueprint_groups where id = %L$s$, v_first)) = 'false|' || v_used_count, 'the used row is kept as it was, out of use';
  assert t.group_id(v_section, 1) <> v_first and t.group_id(v_section, 2) <> v_second, 'new rows take their places';
  assert split_part(t.shape(v_section), ',', 1) = 'P4 đầu/1/3' and split_part(t.shape(v_section), ',', 2) = 'P4 sau/4/1', 'with the new ranges';
  assert t.val(format($s$select count(*) from public.question_groups g join public.exam_items i on i.group_id = g.id where i.exam_id = %L and g.template_group_id = %L$s$, v_exam, v_first)) = '1', 'the exam keeps the old template row';
  assert (select (x -> 'template' ->> 'question_count') from jsonb_array_elements(public.fc_exams_get_authoring(v_exam) -> 'groups') x where x ->> 'template_group_id' = v_first::text) = v_used_count, 'and its count';
  assert t.val(format($s$select public.fc_exams_check_template_ranges(%L)::text$s$, v_section)) = 'true', 'the section is still covered in order';
end $$;

-- 6. Taking a used group out keeps its row out of use; a retired frame is not edited.
do $$
declare
  v_section uuid := (select id from t.kept where name = 'seed');
  v_items jsonb := t.items((select id from t.kept where name = 'seed'));
  v_last uuid := t.group_id(v_section, jsonb_array_length(t.items((select id from t.kept where name = 'seed'))));
  v_n integer := jsonb_array_length(v_items);
  v_before jsonb;
begin
  v_before := v_items -> (v_n - 2);
  v_items := jsonb_set(v_items - (v_n - 1), array[(v_n - 2)::text], v_before || jsonb_build_object('label', 'P4 cuối', 'question_count', (v_before ->> 'question_count')::int + (v_items -> (v_n - 1) ->> 'question_count')::int));
  perform public.fc_exams_save_section_templates(v_section, v_items);
  assert t.val(format($s$select active::text from public.exam_blueprint_groups where id = %L$s$, v_last)) = 'false', 'kept, out of use';
  assert t.val(format($s$select public.fc_exams_check_template_ranges(%L)::text$s$, v_section)) = 'true', 'covered';
end $$;
reset role;
update public.exam_blueprints set status = 'retired' where id = (select id from t.kept where name = 'seed-frame');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select t.expect_error($q$select public.fc_exams_save_section_templates((select id from t.kept where name = 'seed'), t.items((select id from t.kept where name = 'seed')))$q$, '23514');

rollback;
