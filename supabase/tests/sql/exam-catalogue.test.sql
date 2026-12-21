-- Admin manages exam types and formats (docs/plans/2026-12-12-admin-exam-catalogue-design.md §6.1, TPK-BPR-05), run by scripts/test-db.sh.
--   ...e1 admin   ...e2 editor   ...e3 learner
-- The seeded rows are found by their codes, never by id (the ids on the real database differ from the seed).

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
grant execute on function t.as_user(uuid) to public;
create function t.type_id(p_code text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.exam_types where code = p_code
$$;
create function t.format_id(p_code text, p_delivery text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.exam_formats where code = p_code and delivery = p_delivery
$$;
create function t.audits(p_action text) returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.admin_audit_logs where action = p_action
$$;
create function t.val(p_sql text) returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  execute p_sql into v;
  return v;
end;
$$;
grant execute on all functions in schema t to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'admin'),
  ('00000000-0000-4000-8000-0000000000e2', 'editor');

-- One draft exam on a TOPIK II paper reading frame, to be counted.
insert into public.exams (code, title, blueprint_id, status)
select 'p4-count', 'Đếm', b.id, 'draft'
from public.exam_blueprints b join public.exam_blueprint_sections s on s.blueprint_id = b.id
where b.format_id = t.format_id('topik-ii', 'pbt') and s.skill = 'reading' and b.status = 'active'
order by b.version limit 1;

set local role authenticated;

-- 1. A learner reads nothing; an editor reads but does not write.
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_error($q$select public.fc_exams_list_exam_catalogue()$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$
declare v jsonb := public.fc_exams_list_exam_catalogue();
begin
  assert (select count(*) from jsonb_array_elements(v -> 'types') x where x ->> 'code' = 'topik') = 1, 'the editor sees the types';
  assert (select (x ->> 'format_count')::int from jsonb_array_elements(v -> 'types') x where x ->> 'code' = 'topik') = 4, 'TOPIK has four formats';
  assert (select (x ->> 'frame_count')::int from jsonb_array_elements(v -> 'formats') x where x ->> 'code' = 'topik-ii' and x ->> 'delivery' = 'pbt') = 4, 'TOPIK II paper has four frames';
  assert (select (x ->> 'exam_count')::int from jsonb_array_elements(v -> 'formats') x where x ->> 'code' = 'topik-ii' and x ->> 'delivery' = 'pbt') = 1, 'one exam on TOPIK II paper';
  assert (select (x ->> 'exam_count')::int from jsonb_array_elements(v -> 'formats') x where x ->> 'code' = 'topik-i' and x ->> 'delivery' = 'ibt') = 0, 'none on TOPIK I computer';
  assert (select x ->> 'type_id' from jsonb_array_elements(v -> 'formats') x where x ->> 'code' = 'topik-i' and x ->> 'delivery' = 'pbt') = t.type_id('topik')::text, 'formats carry their type';
end $$;
select t.expect_error($q$select public.fc_exams_save_exam_type(null, 'jlpt-x', 'JLPT X', 9, false)$q$, '42501');
select t.expect_error($q$select public.fc_exams_save_exam_format(null, t.type_id('topik'), 'iii', 'TOPIK III', 'pbt', 'TOPIK III (PBT)', true)$q$, '42501');

-- 2. Exam types: shape, duplicates, fixed code, no audit when nothing changes.
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_error($q$select public.fc_exams_save_exam_type(null, 'Bad Code', 'X', 9, true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_type(null, 'a--b', 'X', 9, true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_type(null, repeat('a', 33), 'X', 9, true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_type(null, 'opic', '   ', 9, true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_type(null, 'opic', repeat('n', 81), 9, true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_type(null, 'opic', 'OPIc', 0, true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_type(null, 'topik', 'TOPIK again', 9, true)$q$, '23505');
select t.expect_error($q$select public.fc_exams_save_exam_type('00000000-0000-4000-8000-0000000000ff', 'opic', 'OPIc', 9, true)$q$, '22023');
do $$
declare v_id uuid;
begin
  v_id := public.fc_exams_save_exam_type(null, 'opic', '  OPIc  ', 9, false);
  assert t.val(format($s$select name from public.exam_types where id = %L$s$, v_id)) = 'OPIc', 'the name is trimmed';
  assert t.audits('exam.type_created') = 1, 'one audit row for the new type';
  perform public.fc_exams_save_exam_type(v_id, 'opic', 'OPIc', 9, false);
  assert t.audits('exam.type_updated') = 0, 'nothing changed, nothing audited';
  perform public.fc_exams_save_exam_type(v_id, 'opic', 'OPIc test', 10, true);
  assert t.val(format($s$select name || '|' || sort_order || '|' || active from public.exam_types where id = %L$s$, v_id)) = 'OPIc test|10|true', 'name, order and use change';
  assert t.audits('exam.type_updated') = 1, 'one audit row for the change';
  assert t.val($s$select (before ->> 'name') || '>' || (after ->> 'name') from public.admin_audit_logs where action = 'exam.type_updated'$s$) = 'OPIc>OPIc test', 'before and after';
end $$;
select t.expect_error($q$select public.fc_exams_save_exam_type(t.type_id('topik'), 'topik-x', 'TOPIK', 1, true)$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_exam_type(t.type_id('topik'), ' TOPIK ', 'TOPIK', 1, true)$q$, '23514');

-- 3. Exam formats: the code is made from the type and the level; type, level code and delivery stay fixed.
select t.expect_error($q$select public.fc_exams_save_exam_format(null, '00000000-0000-4000-8000-0000000000ff', 'iii', 'TOPIK III', 'pbt', 'X', true)$q$, '23503');
select t.expect_error($q$select public.fc_exams_save_exam_format(null, t.type_id('topik'), 'iii', null, 'pbt', 'X', true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_format(null, t.type_id('topik'), 'III', 'TOPIK III', 'pbt', 'X', true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_format(null, t.type_id('topik'), 'iii', 'TOPIK III', 'cbt', 'X', true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_format(null, t.type_id('topik'), 'iii', 'TOPIK III', 'pbt', ' ', true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_format(null, t.type_id('topik'), 'ii', 'TOPIK II', 'pbt', 'Again', true)$q$, '23505');
do $$
declare v_id uuid;
begin
  v_id := public.fc_exams_save_exam_format(null, t.type_id('topik'), 'iii', 'TOPIK III', 'pbt', 'TOPIK III (PBT)', false);
  assert t.val(format($s$select code || '|' || delivery || '|' || level_code || '|' || active from public.exam_formats where id = %L$s$, v_id)) = 'topik-iii|pbt|iii|false', 'code from type and level';
  assert t.audits('exam.format_created') = 1, 'audited';
  perform public.fc_exams_save_exam_format(null, t.type_id('opic'), null, null, 'ibt', 'OPIc (IBT)', true);
  assert t.val($s$select count(*) from public.exam_formats where code = 'opic' and delivery = 'ibt' and level_code is null$s$) = '1', 'a type without levels gives its own code';
  perform public.fc_exams_save_exam_format(v_id, t.type_id('topik'), 'iii', 'TOPIK 3', 'pbt', 'TOPIK 3 (giấy)', true);
  assert t.val(format($s$select name || '|' || level_name || '|' || active from public.exam_formats where id = %L$s$, v_id)) = 'TOPIK 3 (giấy)|TOPIK 3|true', 'name, level name and use change';
  assert t.audits('exam.format_updated') = 1, 'one audit row';
  perform public.fc_exams_save_exam_format(v_id, null, null, 'TOPIK 3', null, 'TOPIK 3 (giấy)', true);
  assert t.audits('exam.format_updated') = 1, 'null fixed fields keep theirs, nothing changed';
end $$;
select t.expect_error($q$select public.fc_exams_save_exam_format(t.format_id('topik-iii', 'pbt'), t.type_id('topik'), 'iii', 'TOPIK 3', 'ibt', 'X', true)$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_exam_format(t.format_id('topik-iii', 'pbt'), t.type_id('topik'), 'iv', 'TOPIK 3', 'pbt', 'X', true)$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_exam_format(t.format_id('topik-iii', 'pbt'), t.type_id('opic'), 'iii', 'TOPIK 3', 'pbt', 'X', true)$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_exam_format(t.format_id('opic', 'ibt'), t.type_id('opic'), null, 'Level', 'ibt', 'X', true)$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_exam_format('00000000-0000-4000-8000-0000000000ff', null, null, null, null, 'X', true)$q$, '22023');

-- 4. An inactive format or exam type only stops new exams (P4 decision 2): published exams stay in the learners' catalogue.
reset role;
insert into public.exam_versions (exam_id, version, blueprint_id, scale_id, snapshot, question_ids, media_ids, total_questions, total_score, total_seconds)
select e.id, 1, e.blueprint_id, (select c.id from public.exam_scoring_scales c where c.blueprint_id = e.blueprint_id and c.version = 1),
  '{"exam": {"code": "p4-count", "title": "Đếm"}, "groups": []}', '{}', '{}', 1, 1, 60
from public.exams e where e.code = 'p4-count';
create table t.kept as select blueprint_id from public.exams where code = 'p4-count';
grant select on t.kept to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  assert exists (select 1 from public.fc_exams_list_formats() where code = 'topik-ii' and delivery = 'pbt'), 'listed while in use';
  perform public.fc_exams_save_exam_format(t.format_id('topik-ii', 'pbt'), null, null, 'TOPIK II', null, 'TOPIK II (PBT)', false);
  assert exists (select 1 from public.fc_exams_list_formats() where code = 'topik-ii' and delivery = 'pbt'), 'an inactive format keeps its published exams for learners';
  assert not exists (select 1 from jsonb_array_elements(public.fc_exams_list_frames()) x where x ->> 'format_code' = 'topik-ii'), 'no frame of it to create an exam';
  assert not exists (select 1 from jsonb_array_elements(public.fc_exams_list_template_frames()) x where x ->> 'level_code' = 'ii'), 'nor in the template dropdowns';
end $$;
select t.expect_error($q$select public.fc_exams_create_exam('Mới', null, (select blueprint_id from t.kept), null, false)$q$, '23514');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin
  assert exists (select 1 from public.fc_exams_list_formats() where code = 'topik-ii' and delivery = 'pbt'), 'the learner still sees it';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_exams_save_exam_format(t.format_id('topik-ii', 'pbt'), null, null, 'TOPIK II', null, 'TOPIK II (PBT)', true);
select public.fc_exams_save_exam_type(t.type_id('topik'), 'topik', 'TOPIK', 1, false);
select t.expect_error($q$select public.fc_exams_create_exam('Mới', null, (select blueprint_id from t.kept), null, false)$q$, '23514');
do $$ begin
  assert not exists (select 1 from jsonb_array_elements(public.fc_exams_list_frames()) x where x ->> 'format_code' = 'topik-ii'), 'an inactive type hides its frames';
end $$;
select public.fc_exams_save_exam_type(t.type_id('topik'), 'topik', 'TOPIK', 1, true);
do $$ begin
  assert public.fc_exams_create_exam('Mới', null, (select blueprint_id from t.kept), null, false) is not null, 'in use again: exams can be made';
end $$;

rollback;
