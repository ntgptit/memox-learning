-- Exam templates: the exam types, the type and level of a format, the TOPIK II reading group templates, generated exam codes
-- (migrations 20261123100000..100600), run by scripts/test-db.sh.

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
create function t.frame(p_code text, p_skill text) returns uuid language sql security definer set search_path = '' as $$
  select b.id from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id join public.exam_blueprint_sections s on s.blueprint_id = b.id
  where f.code = p_code and f.delivery = 'pbt' and s.skill = p_skill and b.status = 'active'
  order by b.effective_from desc, b.version desc limit 1
$$;
grant execute on function t.frame(text, text) to public;
create function t.reading_section() returns uuid language sql security definer set search_path = '' as $$
  select s.id from public.exam_blueprint_sections s join public.exam_blueprints b on b.id = s.blueprint_id
  where b.id = t.frame('topik-ii', 'reading') and s.skill = 'reading'
$$;
grant execute on function t.reading_section() to public;

create function t.code_of(p_exam uuid) returns text language sql security definer set search_path = '' as $$ select code from public.exams where id = p_exam $$;
grant execute on function t.code_of(uuid) to public;

create function t.listening_section() returns uuid language sql security definer set search_path = '' as $$
  select s.id from public.exam_blueprint_sections s where s.blueprint_id = t.frame('topik-ii', 'listening') and s.skill = 'listening'
$$;
grant execute on function t.listening_section() to public;

-- Exam types and the level of a format -----------------------------------------------------------------------------------------

do $$
begin
  assert (select string_agg(code, ',' order by sort_order) from public.exam_types) = 'topik,jlpt,toeic,ielts,hsk', 'five exam types in order';
  assert (select string_agg(code, ',' order by sort_order) from public.exam_types where active) = 'topik', 'only TOPIK has templates';
  assert (
    select string_agg(f.code || ':' || f.delivery || ':' || t.code || ':' || f.level_code || ':' || f.level_name, ',' order by f.code, f.delivery)
    from public.exam_formats f join public.exam_types t on t.id = f.type_id
  ) = 'topik-i:ibt:topik:i:TOPIK I,topik-i:pbt:topik:i:TOPIK I,topik-ii:ibt:topik:ii:TOPIK II,topik-ii:pbt:topik:ii:TOPIK II', 'the four formats know their exam and level';
end $$;

select t.expect_error($$insert into public.exam_types (code, name, sort_order) values ('topik', 'Again', 9)$$, '23505');
select t.expect_error($$insert into public.exam_types (code, name, sort_order) values ('Bad Code', 'Bad', 9)$$, '23514');
select t.expect_error($$update public.exam_formats set level_code = 'i', level_name = null where code = 'topik-i'$$, '23514');
select t.expect_error($$insert into public.exam_formats (code, delivery, name, type_id, level_code, level_name)
  select 'topik-i-copy', 'pbt', 'TOPIK I copy', type_id, 'i', 'TOPIK I' from public.exam_formats where code = 'topik-i' and delivery = 'pbt'$$, '23505');

-- TOPIK II reading group templates ---------------------------------------------------------------------------------------------

do $$
declare
  v_section uuid := t.reading_section();
begin
  assert (select count(*) from public.exam_blueprint_groups where section_id = v_section and active) = 18, 'eighteen reading groups (11~12 retired into 9~12)';
  assert (select sum(question_count) from public.exam_blueprint_groups where section_id = v_section and active)
    = (select question_count from public.exam_blueprint_sections where id = v_section), 'the groups add up to the 50 questions';
  -- Each range starts where the previous ended, and the label and lead-in name the same range.
  assert not exists (
    select 1 from (
      select g.*, 1 + coalesce(sum(question_count) over (order by position rows between unbounded preceding and 1 preceding), 0) as expected_first
      from public.exam_blueprint_groups g where g.section_id = v_section and g.active
    ) x
    where x.first_question <> x.expected_first
       or x.label <> x.first_question || '~' || (x.first_question + x.question_count - 1)
       or x.instruction not like '※ [' || x.first_question || '～' || (x.first_question + x.question_count - 1) || ']%'
  ), 'ranges are contiguous and consistent with the label and the lead-in';
  assert (select string_agg(label, ',' order by position) from public.exam_blueprint_groups where section_id = v_section and active)
    = '1~2,3~4,5~8,9~12,13~15,16~18,19~20,21~22,23~24,25~27,28~31,32~34,35~38,39~41,42~43,44~45,46~47,48~50', 'the approved list';
  assert (select string_agg(label, ',' order by position) from public.exam_blueprint_groups where section_id = v_section and active and has_passage)
    = '19~20,21~22,23~24,42~43,44~45,46~47,48~50', 'seven groups have a shared passage';
  assert (select string_agg(label, ',' order by position) from public.exam_blueprint_groups where section_id = v_section and active and question_content = 'image')
    = '5~8,9~12', 'two groups start with picture questions';
  assert (select question_contents from public.exam_blueprint_groups where section_id = v_section and active and label = '9~12')
    = array['image', 'image', 'text', 'text'], '9~12: two graphs, then two texts';
  assert (select string_agg(label, ',' order by position) from public.exam_blueprint_groups where section_id = v_section and active and option_columns = 4) = '39~41', 'only 39~41 has four columns';
  assert not exists (
    select 1 from public.exam_blueprint_groups where section_id = v_section
      and (has_example or has_passage_image or has_transcript or option_kind <> 'text' or prompt_mode <> 'shown')
  ), 'the other flags are the defaults';
  -- Groups that look alike are separate rows (28~31 as 16~18, 35~38 as 32~34, 42~43 as 23~24).
  assert (select count(distinct (has_passage, question_content, option_columns, option_kind, prompt_mode)) from public.exam_blueprint_groups where section_id = v_section and active) = 4,
    'four distinct flag combinations';
end $$;

-- TOPIK II listening group templates -------------------------------------------------------------------------------------------

do $$
declare
  v_section uuid := t.listening_section();
begin
  assert (select count(*) from public.exam_blueprint_groups where section_id = v_section) = 20, 'twenty listening groups';
  assert (select sum(question_count) from public.exam_blueprint_groups where section_id = v_section)
    = (select question_count from public.exam_blueprint_sections where id = v_section), 'the groups add up to the 50 questions';
  assert not exists (
    select 1 from (
      select g.*, 1 + coalesce(sum(question_count) over (order by position rows between unbounded preceding and 1 preceding), 0) as expected_first
      from public.exam_blueprint_groups g where g.section_id = v_section
    ) x
    where x.first_question <> x.expected_first
       or x.label <> x.first_question || '~' || (x.first_question + x.question_count - 1)
       or x.instruction not like '※ [' || x.first_question || '～' || (x.first_question + x.question_count - 1) || ']%'
  ), 'ranges are contiguous and consistent with the label and the lead-in';
  assert (select string_agg(label, ',' order by position) from public.exam_blueprint_groups where section_id = v_section)
    = '1~3,4~8,9~12,13~16,17~20,21~22,23~24,25~26,27~28,29~30,31~32,33~34,35~36,37~38,39~40,41~42,43~44,45~46,47~48,49~50', 'the approved list';
  assert (select string_agg(label, ',' order by position) from public.exam_blueprint_groups where section_id = v_section and option_kind = 'image') = '1~3', 'only 1~3 has picture options';
  assert (select option_columns from public.exam_blueprint_groups where section_id = v_section and position = 1) = 2, '1~3 prints two columns';
  assert (select string_agg(label, ',' order by position) from public.exam_blueprint_groups where section_id = v_section and prompt_mode = 'hidden')
    = '1~3,4~8,9~12,13~16,17~20', 'the first five groups print no question text';
  assert (select count(*) from public.exam_blueprint_groups where section_id = v_section and prompt_mode = 'shown') = 15, 'fifteen groups print it';
  assert (select instruction from public.exam_blueprint_groups where section_id = v_section and label = '9~12') like '%__여자__%', 'the underlined speaker is kept';
  assert (select instruction from public.exam_blueprint_groups where section_id = v_section and label = '17~20') like '%__남자__%', 'the underlined speaker is kept';
  assert not exists (
    select 1 from public.exam_blueprint_groups where section_id = v_section
      and (not has_transcript or has_example or has_passage or has_passage_image or question_content <> 'text' or not active)
  ), 'transcript on, no <보기>, no passage';
end $$;

select t.expect_error($$insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, option_columns)
  values (t.reading_section(), 90, 'x', 90, 1, '※', 3)$$, '23514');
select t.expect_error($$insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction)
  values (t.reading_section(), 1, 'dup', 90, 1, '※')$$, '23505');
select t.expect_error($$insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, has_passage_image)
  values (t.reading_section(), 91, 'x', 90, 1, '※', true)$$, '23514');
select t.expect_error($$insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction, question_content)
  values (t.reading_section(), 92, 'x', 90, 1, '※', 'audio')$$, '23514');

-- updated_at follows an update.
do $$
declare v_before timestamptz;
begin
  select updated_at into v_before from public.exam_blueprint_groups where section_id = t.reading_section() and position = 1;
  perform pg_sleep(0.01);
  update public.exam_blueprint_groups set label = '1~2' where section_id = t.reading_section() and position = 1;
  assert (select updated_at from public.exam_blueprint_groups where section_id = t.reading_section() and position = 1) > v_before, 'updated_at moves';
end $$;

-- The screen reads the templates and creates exams without a code ---------------------------------------------------------------

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'admin');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f1', true);

do $$
declare
  v_listed jsonb := public.fc_exams_list_group_templates(t.frame('topik-ii', 'reading'));
  v_a uuid := public.fc_exams_create_exam('Đọc A', null, t.frame('topik-ii', 'reading'), null, false);
  v_b uuid := public.fc_exams_create_exam('Đọc B', '   ', t.frame('topik-ii', 'reading'), null, false);
  v_c uuid := public.fc_exams_create_exam('Nghe', null, t.frame('topik-i', 'listening'), 'single', false);
  v_manual uuid := public.fc_exams_create_exam('Tay', 'Tay-1', t.frame('topik-i', 'reading'), null, false);
begin
  assert jsonb_array_length(v_listed) = 18, 'the screen gets the 18 groups';
  assert v_listed -> 0 ->> 'label' = '1~2' and v_listed -> 13 ->> 'label' = '39~41' and (v_listed -> 13 ->> 'option_columns')::int = 4, 'in order, with the flags';
  assert jsonb_array_length(public.fc_exams_list_group_templates(t.frame('topik-ii', 'listening'))) = 20, 'listening lists its twenty';
  assert jsonb_array_length(public.fc_exams_list_group_templates(t.frame('topik-i', 'reading'))) = 16, 'TOPIK I reading lists its sixteen';
  assert jsonb_array_length(public.fc_exams_list_group_templates(t.frame('topik-i', 'listening'))) = 10, 'TOPIK I listening lists its ten';
  assert (public.fc_exams_list_group_templates(t.frame('topik-i', 'listening')) -> 4 ->> 'option_kind') = 'image'
     and (public.fc_exams_list_group_templates(t.frame('topik-i', 'listening')) -> 0 ->> 'has_example')::boolean
     and (public.fc_exams_list_group_templates(t.frame('topik-i', 'listening')) -> 7 ->> 'prompt_mode') = 'shown', 'TOPIK I listening flags';
  assert (public.fc_exams_list_group_templates(t.frame('topik-i', 'reading')) -> 12 ->> 'has_passage_image')::boolean
     and not (public.fc_exams_list_group_templates(t.frame('topik-i', 'reading')) -> 9 ->> 'has_passage')::boolean
     and (public.fc_exams_list_group_templates(t.frame('topik-i', 'reading')) -> 2 ->> 'question_content') = 'image'
     and (public.fc_exams_list_group_templates(t.frame('topik-i', 'reading')) -> 15 ->> 'first_question')::int = 39, 'TOPIK I reading flags, numbered from 1';
  assert t.code_of(v_a) ~ '^topik-ii-pbt-reading-[0-9a-f]{6}$', 'generated from the frame';
  assert t.code_of(v_c) ~ '^topik-i-pbt-listening-[0-9a-f]{6}$', 'listening code';
  assert t.code_of(v_a) <> t.code_of(v_b), 'two exams of one frame get two codes';
  assert t.code_of(v_manual) = 'tay-1', 'a given code is kept (lowercased)';
end $$;

select t.expect_error($$select public.fc_exams_list_group_templates('00000000-0000-4000-8000-0000000000aa')$$, '23503');
select t.expect_error($$select public.fc_exams_generate_exam_code(t.frame('topik-ii', 'reading'))$$, '42501');

rollback;
select 'exam-templates: ok' as result;
