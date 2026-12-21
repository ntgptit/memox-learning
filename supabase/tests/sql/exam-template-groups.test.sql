-- Exams made from group templates: the groups, their links and blank questions, the locks that keep the template's structure, and the
-- frames offered to the create-exam dropdowns (migrations 20261123100800..101600), run by scripts/test-db.sh.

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
-- The group of an exam at a position, and a value of its template (the tables are closed to the signed-in role).
create function t.group_at(p_exam uuid, p_position integer) returns uuid language sql security definer set search_path = '' as $$
  select group_id from public.exam_items where exam_id = p_exam and position = p_position
$$;
grant execute on function t.group_at(uuid, integer) to public;
create function t.first_question(p_group uuid) returns uuid language sql security definer set search_path = '' as $$
  select id from public.questions where group_id = p_group order by position limit 1
$$;
grant execute on function t.first_question(uuid) to public;
create function t.issues_of(p_exam uuid) returns jsonb language sql security definer set search_path = '' as $$
  select public.fc_exams_check_exam(p_exam) -> 'issues'
$$;
grant execute on function t.issues_of(uuid) to public;
create function t.question_media_of(p_group uuid, p_position integer) returns uuid language sql security definer set search_path = '' as $$
  select media_id from public.questions where group_id = p_group order by position offset p_position - 1 limit 1
$$;
grant execute on function t.question_media_of(uuid, integer) to public;
create function t.insert_audio(p_id uuid, p_name text) returns void language sql security definer set search_path = '' as $$
  insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name) values (p_id, p_id || '.mp3', 'audio', 'audio/mpeg', 1000, p_name)
$$;
grant execute on function t.insert_audio(uuid, text) to public;
create function t.exam_media_of(p_exam uuid) returns uuid language sql security definer set search_path = '' as $$
  select audio_media_id from public.exams where id = p_exam
$$;
grant execute on function t.exam_media_of(uuid) to public;
create function t.group_media_of(p_group uuid) returns uuid language sql security definer set search_path = '' as $$
  select media_id from public.question_groups where id = p_group
$$;
grant execute on function t.group_media_of(uuid) to public;
create function t.code_of(p_exam uuid) returns text language sql security definer set search_path = '' as $$
  select code from public.exams where id = p_exam
$$;
grant execute on function t.code_of(uuid) to public;
create function t.template_of(p_group uuid) returns uuid language sql security definer set search_path = '' as $$
  select template_group_id from public.question_groups where id = p_group
$$;
grant execute on function t.template_of(uuid) to public;
create function t.leadin_of(p_group uuid) returns text language sql security definer set search_path = '' as $$
  select instruction from public.question_groups where id = p_group
$$;
grant execute on function t.leadin_of(uuid) to public;
create function t.active_of(p_template uuid) returns boolean language sql security definer set search_path = '' as $$
  select active from public.exam_blueprint_groups where id = p_template
$$;
grant execute on function t.active_of(uuid) to public;
create function t.count_of(p_what text, p_exam uuid) returns bigint language sql security definer set search_path = '' as $$
  select case p_what
    when 'groups' then (select count(*) from public.exam_items where exam_id = p_exam)
    when 'linked' then (select count(*) from public.exam_items i join public.question_groups g on g.id = i.group_id where i.exam_id = p_exam and g.template_group_id is not null)
    when 'questions' then (select count(*) from public.exam_items i join public.questions q on q.group_id = i.group_id where i.exam_id = p_exam)
    when 'blank_options' then (select count(*) from public.exam_items i join public.questions q on q.group_id = i.group_id join public.question_options o on o.question_id = q.id where i.exam_id = p_exam and o.body = '')
  end
$$;
grant execute on function t.count_of(text, uuid) to public;
create function t.instruction_of(p_group uuid) returns text language sql security definer set search_path = '' as $$
  select instruction || ' | ' || option_kind || ' | ' || option_columns || ' | ' || prompt_mode from public.question_groups where id = p_group
$$;
grant execute on function t.instruction_of(uuid) to public;
create function t.switch_off_templates(p_code text, p_skill text) returns void language sql security definer set search_path = '' as $$
  update public.exam_blueprint_groups g set active = false
  from public.exam_blueprint_sections s join public.exam_blueprints b on b.id = s.blueprint_id join public.exam_formats f on f.id = b.format_id
  where g.section_id = s.id and f.code = p_code and f.delivery = 'pbt' and s.skill = p_skill
$$;
grant execute on function t.switch_off_templates(text, text) to public;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000f1', 'admin');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000f1', true);

-- The dropdowns' frames ----------------------------------------------------------------------------------------------------------

do $$
declare
  v_frames jsonb := public.fc_exams_list_template_frames();
begin
  assert jsonb_array_length(v_frames) = 8, 'the four TOPIK paper frames have templates, in two editions';
  assert (select string_agg(f ->> 'level_code' || '-' || (f ->> 'skill') || ':' || (f ->> 'group_count'), ',' order by f ->> 'level_code', f ->> 'skill') from jsonb_array_elements(v_frames) f where f ->> 'edition' = '83–')
    = 'i-listening:10,i-reading:16,ii-listening:20,ii-reading:18', 'with their group counts';
  assert (select bool_and(f ->> 'type_code' = 'topik' and f ->> 'level_name' = 'TOPIK ' || upper(f ->> 'level_code') and f ->> 'delivery' = 'pbt') from jsonb_array_elements(v_frames) f), 'exam, level and delivery are read from data';
end $$;

-- An exam made from a template ---------------------------------------------------------------------------------------------------

do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Đọc', null, t.frame('topik-ii', 'reading'), null, false);
begin
  assert t.count_of('groups', v_exam) = 0, 'a new exam is empty until the templates are applied';
  assert public.fc_exams_apply_group_templates(v_exam) = 18, 'eighteen groups made';
  assert t.count_of('groups', v_exam) = 18 and t.count_of('linked', v_exam) = 18, 'all linked to their templates';
  assert t.count_of('questions', v_exam) = 50 and t.count_of('blank_options', v_exam) = 200, 'fifty blank questions of four blank options';
  assert public.fc_exams_apply_group_templates(v_exam) = 0 and t.count_of('groups', v_exam) = 18, 'applying twice changes nothing';
  assert t.instruction_of(t.group_at(v_exam, 1)) = '※ [1～2] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오. | text | 1 | shown', 'the lead-in and layout come from the template';
  assert t.instruction_of(t.group_at(v_exam, 14)) like '%39～41%| text | 4 | shown', '39~41 keeps four columns';
  assert (select count(*) from jsonb_array_elements(public.fc_exams_get_authoring(v_exam) -> 'groups') g where g ->> 'template_group_id' is not null) = 18, 'the authoring payload names the template of each group';
  assert (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 0 -> 'questions' -> 0 ->> 'number') = '1'
     and (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 17 -> 'questions' -> 2 ->> 'number') = '50', 'numbers run 1 to 50 as before';
  assert (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 0 -> 'questions' -> 0 ->> 'points') = '2', 'two points a question';
  assert (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 6 -> 'template' ->> 'has_passage') = 'true'
     and (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 6 -> 'template' ->> 'label') = '19~20'
     and (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 2 -> 'template' ->> 'question_content') = 'image'
     and (public.fc_exams_get_authoring(v_exam) -> 'groups' -> 0 -> 'template' ->> 'has_passage') = 'false', 'each group carries the flags of its template';
end $$;

-- A frame without templates is left empty, and an exam with groups of its own is not mixed. Every paper frame has templates now
-- (TOPIK I since 20261203100000), so the TOPIK I reading ones are switched off for this check (rolled back with the test).
select t.switch_off_templates('topik-i', 'reading');
do $$
declare
  v_empty uuid := public.fc_exams_create_exam('Không template', null, t.frame('topik-i', 'reading'), null, false);
  v_own uuid := public.fc_exams_create_exam('Tự soạn', null, t.frame('topik-ii', 'reading'), null, false);
begin
  assert public.fc_exams_apply_group_templates(v_empty) = 0 and t.count_of('groups', v_empty) = 0, 'no templates, no groups';
  perform public.fc_exams_save_group(v_own, null, '{"instruction": "※ tự gõ"}'::jsonb);
  perform t.expect_error(format($q$select public.fc_exams_apply_group_templates(%L)$q$, v_own), '23514');
end $$;

-- Listening: the exam's audio mode is kept, groups are made either way.
do $$
declare
  v_single uuid := public.fc_exams_create_exam('Nghe 1', null, t.frame('topik-ii', 'listening'), 'single', false);
  v_each uuid := public.fc_exams_create_exam('Nghe 2', null, t.frame('topik-ii', 'listening'), 'per_group', false);
begin
  assert public.fc_exams_apply_group_templates(v_single) = 20 and t.count_of('questions', v_single) = 50, 'twenty listening groups, fifty questions';
  assert public.fc_exams_apply_group_templates(v_each) = 20 and t.count_of('questions', v_each) = 50, 'also with a file per group';
  assert t.instruction_of(t.group_at(v_single, 1)) like '※ [1～3]%| image | 2 | hidden', 'picture options in two columns, no question text';
  assert t.instruction_of(t.group_at(v_single, 3)) like '%__여자__%| text | 1 | hidden', 'the underlined speaker stays';
  assert t.instruction_of(t.group_at(v_single, 6)) like '※ [21～22]%| text | 1 | shown', 'later groups print the question text';
end $$;

-- The template's structure is locked ---------------------------------------------------------------------------------------------

do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Khoá', null, t.frame('topik-ii', 'reading'), null, false);
  v_first uuid;
  v_question uuid;
  v_before text;
begin
  perform public.fc_exams_apply_group_templates(v_exam);
  v_first := t.group_at(v_exam, 1);
  v_question := t.first_question(v_first);
  v_before := t.instruction_of(v_first);
  -- Content is written in the exam; the layout stays the template's even when the payload says otherwise. The lead-in may be the exam's own
  -- (a round that worded it differently, owner 2026-12-03), and a blank one goes back to the template's.
  perform public.fc_exams_save_group(v_exam, v_first, '{"instruction": "※ khác", "option_kind": "image", "option_columns": 4, "prompt_mode": "hidden", "body": "Đoạn văn"}'::jsonb);
  assert t.instruction_of(v_first) = '※ khác | text | 1 | shown', 'the layout is locked, the lead-in is the exam''s';
  perform public.fc_exams_save_group(v_exam, v_first, '{"body": "Đoạn văn"}'::jsonb);
  assert t.instruction_of(v_first) = '※ khác | text | 1 | shown', 'a save without a lead-in keeps it';
  perform public.fc_exams_save_group(v_exam, v_first, '{"instruction": "  "}'::jsonb);
  assert t.instruction_of(v_first) = v_before, 'a blank lead-in goes back to the template''s';
  perform public.fc_exams_save_question(v_exam, v_first, v_question, '{"type": "mcq", "prompt": "Câu 1", "options": [{"body": "a"}, {"body": "b"}, {"body": "c"}, {"body": "d"}], "correct": 2}'::jsonb);
  assert t.count_of('questions', v_exam) = 50, 'a draft is saved in place';
  perform t.expect_error(format($q$select public.fc_exams_save_group(%L, null, '{}'::jsonb)$q$, v_exam), '23514');
  perform t.expect_error(format($q$select public.fc_exams_delete_group(%L, %L)$q$, v_exam, v_first), '23514');
  perform t.expect_error(format($q$select public.fc_exams_move_group(%L, %L, 1)$q$, v_exam, v_first), '23514');
  perform t.expect_error(format($q$select public.fc_exams_save_question(%L, %L, null, '{"type": "mcq", "prompt": "x", "options": [{"body": "a"}, {"body": "b"}]}'::jsonb)$q$, v_exam, v_first), '23514');
  perform t.expect_error(format($q$select public.fc_exams_delete_question(%L, %L)$q$, v_exam, v_question), '23514');
end $$;

-- Publishing asks for what the template says a group holds ----------------------------------------------------------------------

do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Kiểm', null, t.frame('topik-ii', 'reading'), null, false);
  v_first uuid;
  v_issues jsonb;
begin
  perform public.fc_exams_apply_group_templates(v_exam);
  v_first := t.group_at(v_exam, 1);
  perform public.fc_exams_save_question(v_exam, v_first, t.first_question(v_first), '{"type": "mcq", "prompt": "Câu 1", "options": [{"body": "a"}, {"body": "b"}, {"body": "c"}, {"body": "d"}], "correct": 2}'::jsonb);
  v_issues := t.issues_of(v_exam);
  assert not (v_issues @> '[{"code": "prompt_missing", "number": 1}]'::jsonb), 'a written question text is not missing';
  assert v_issues @> '[{"code": "prompt_missing", "number": 2}]'::jsonb, 'the second question has no text yet';
  assert v_issues @> '[{"code": "question_image_missing", "number": 5}]'::jsonb, 'a picture question of the template needs its picture';
  assert v_issues @> '[{"code": "passage_missing", "position": 8}]'::jsonb, 'a group with a passage needs it';
  assert not (v_issues @> '[{"code": "passage_missing", "position": 1}]'::jsonb), 'a group without a passage does not';
end $$;

-- The admin changes a template ---------------------------------------------------------------------------------------------------

do $$
declare
  v_written uuid := public.fc_exams_create_exam('Đã soạn', null, t.frame('topik-ii', 'reading'), null, false);
  v_blank uuid := public.fc_exams_create_exam('Chưa soạn', null, t.frame('topik-ii', 'reading'), null, false);
  v_template uuid;
  v_new uuid;
  v_group uuid;
  v_old text;
begin
  perform public.fc_exams_apply_group_templates(v_written);
  perform public.fc_exams_apply_group_templates(v_blank);
  v_group := t.group_at(v_written, 1);
  v_template := t.template_of(v_group);
  v_old := t.leadin_of(v_group);
  perform public.fc_exams_save_question(v_written, v_group, t.first_question(v_group), '{"type": "mcq", "prompt": "Đã viết", "options": [{"body": "a"}, {"body": "b"}, {"body": "c"}, {"body": "d"}], "correct": 1}'::jsonb);
  -- The lead-in and the label change in place; it follows the unwritten groups of draft exams only.
  assert public.fc_exams_update_group_template_text(v_template, '1~2', '※ [1～2] chữ mới') >= 1, 'unwritten groups took the new lead-in';
  assert t.leadin_of(t.group_at(v_blank, 1)) = '※ [1～2] chữ mới', 'an unwritten group follows the template';
  assert t.leadin_of(v_group) = v_old, 'a written group keeps the lead-in it was made with';
  perform public.fc_exams_save_group(v_written, v_group, '{}'::jsonb);
  assert t.leadin_of(v_group) = v_old, 'and keeps it when saved again';
  -- A changed structure is a NEW template with another name; the old one stops being offered and the exams made from it are untouched.
  perform t.expect_error(format($q$select public.fc_exams_save_group_template_as_new(%L, '{"label": "1~2", "has_example": false}'::jsonb)$q$, v_template), '23514');
  -- A change that would leave the section's ranges not adding up is refused whole: the old template stays active and nothing new is made.
  perform t.expect_error(format($q$select public.fc_exams_save_group_template_as_new(%L, '{"label": "1~2 (mới)", "question_count": 3}'::jsonb)$q$, v_template), '23514');
  assert t.active_of(v_template), 'the refused change left the old template active';
  assert not exists (select 1 from jsonb_array_elements(public.fc_exams_list_group_templates_manage(t.frame('topik-ii', 'reading'))) g where g ->> 'label' = '1~2 (mới)'), 'and made no new one';
  v_new := public.fc_exams_save_group_template_as_new(v_template, '{"label": "1~2 (mới)", "has_example": false}'::jsonb);
  assert not t.active_of(v_template) and t.active_of(v_new), 'a change that keeps the ranges replaces the old template for new exams';
  assert t.template_of(v_group) = v_template, 'an exam made before still points at the old template';
  assert (select (g ->> 'consistent')::boolean from jsonb_array_elements(public.fc_exams_list_group_templates_manage(t.frame('topik-ii', 'reading'))) g where g ->> 'label' = '1~2 (mới)') = true, 'the management list says the ranges still add up';
  perform public.fc_exams_apply_group_templates(public.fc_exams_create_exam('Vẫn tạo được', null, t.frame('topik-ii', 'reading'), null, false));
end $$;

-- A file per question ------------------------------------------------------------------------------------------------------------

do $$
declare
  v_exam uuid := public.fc_exams_create_exam('Từng câu', null, t.frame('topik-ii', 'listening'), 'per_question', false);
  v_group uuid;
  v_audio uuid := '00000000-0000-4000-8000-0000000000e1';
  v_old uuid := '00000000-0000-4000-8000-0000000000e2';
  v_issues jsonb;
  v_question uuid;
begin
  perform t.insert_audio(v_audio, '1.mp3');
  perform t.insert_audio(v_old, 'old.mp3');
  perform public.fc_exams_apply_group_templates(v_exam);
  v_group := t.group_at(v_exam, 1);
  v_question := t.first_question(v_group);
  v_issues := t.issues_of(v_exam);
  assert v_issues @> '[{"code": "question_audio_missing", "number": 1}]'::jsonb, 'every question needs its audio';
  assert not (v_issues @> '[{"code": "audio_missing"}]'::jsonb), 'and the groups no longer ask for a file of their own';
  perform public.fc_exams_save_question(v_exam, v_group, v_question, jsonb_build_object('type', 'mcq', 'prompt', '', 'media_id', v_audio, 'options', '[{"body": "a"}, {"body": "b"}, {"body": "c"}, {"body": "d"}]'::jsonb, 'correct', 1));
  assert t.question_media_of(v_group, 1) = v_audio, 'the question carries its audio';
  assert not (t.issues_of(v_exam) @> '[{"code": "question_audio_missing", "number": 1}]'::jsonb), 'which answers the check for that question';
  -- the group carries no file of its own, whatever the payload says
  perform public.fc_exams_save_group(v_exam, v_group, jsonb_build_object('media_id', v_old));
  assert t.group_media_of(v_group) is null, 'a group of such an exam has no file';
  -- going back to a file per group drops the audio of the questions
  perform public.fc_exams_update_exam(v_exam, 'Từng câu', t.code_of(v_exam), 'per_group', null);
  assert t.question_media_of(v_group, 1) is null, 'the questions carry no audio in another way of bringing it';
end $$;

rollback;
select 'exam-template-groups: ok' as result;
