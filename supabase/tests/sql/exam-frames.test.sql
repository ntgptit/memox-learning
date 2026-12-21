-- Admin manages exam frames (blueprint + one section + scoring scale) with versions (docs/plans/2026-12-12-admin-exam-catalogue-design.md §6.2,
-- TPK-BPR-02/03), run by scripts/test-db.sh.
--   ...f1 admin   ...f2 editor   ...f3 learner
-- Seeded frames are found by format code, delivery, skill and edition, never by id (the ids on the real database differ from the seed).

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
create function t.format_id(p_code text, p_delivery text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.exam_formats where code = p_code and delivery = p_delivery
$$;
create function t.frame_id(p_code text, p_delivery text, p_skill text, p_edition text) returns uuid language sql stable security definer set search_path = '' as $$
  select b.id from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id join public.exam_blueprint_sections s on s.blueprint_id = b.id
  where f.code = p_code and f.delivery = p_delivery and s.skill = p_skill and b.edition is not distinct from p_edition and b.status = 'active'
$$;
create function t.payload(p_format uuid, p_skill text, p_count integer, p_score integer) returns jsonb language sql immutable as $$
  select jsonb_build_object('format_id', p_format, 'skill', p_skill, 'edition', 'P4', 'effective_from', '2027-01-01', 'regulation_note', 'Thử',
    'question_count', p_count, 'duration_seconds', 600, 'max_score', p_score, 'first_number', 1, 'points', null,
    'bands', jsonb_build_array(jsonb_build_object('level', 0, 'min_total', 0), jsonb_build_object('level', 1, 'min_total', p_score / 2)))
$$;
grant execute on all functions in schema t to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000f1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000f2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000f3', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000f1', 'admin'),
  ('00000000-0000-4000-8000-0000000000f2', 'editor');

-- A draft exam on the TOPIK II paper reading frame of the 83– edition, with its groups made from the template.
create table t.kept (name text primary key, id uuid);
grant all on table t.kept to public;
insert into t.kept values ('seed', t.frame_id('topik-ii', 'pbt', 'reading', '83–'));
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
insert into t.kept select 'exam', public.fc_exams_create_exam('Đề nháp', null, (select id from t.kept where name = 'seed'), null, false);
select public.fc_exams_apply_group_templates((select id from t.kept where name = 'exam'));

-- 1. A learner reads nothing; an editor reads but does not write.
select t.as_user('00000000-0000-4000-8000-0000000000f3');
select t.expect_error($q$select public.fc_exams_list_frames_manage()$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000f2');
do $$
declare v jsonb := (select x from jsonb_array_elements(public.fc_exams_list_frames_manage()) x where x ->> 'id' = (select id::text from t.kept where name = 'seed'));
begin
  assert v ->> 'format_code' = 'topik-ii' and v ->> 'delivery' = 'pbt' and v ->> 'skill' = 'reading' and v ->> 'status' = 'active', 'the frame and its format';
  assert (v ->> 'question_count')::int = 50 and (v ->> 'exam_count')::int = 1 and (v ->> 'published_count')::int = 0, 'counts';
  assert (v ->> 'group_count')::int > 0 and (v ->> 'consistent')::boolean, 'its template groups cover the section';
  assert jsonb_array_length(v -> 'bands') = 5 and (v -> 'bands' -> 0 ->> 'min_total')::int = 0, 'the bands in level order';
end $$;
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20))$q$, '42501');

-- 2. The frame sheet is checked before anything is written.
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload('00000000-0000-4000-8000-0000000000ff', 'reading', 10, 20))$q$, '23503');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'writing', 10, 20))$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 0, 20))$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"duration_seconds": 0}')$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"edition": "  "}')$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"question_count": "10"}')$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"effective_from": "2027-02-30"}')$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"bands": []}')$q$, '22023');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"bands": [{"level": 1, "min_total": 5}]}')$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"bands": [{"level": 0, "min_total": 0}, {"level": 1, "min_total": 12}, {"level": 2, "min_total": 8}]}')$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"bands": [{"level": 0, "min_total": 0}, {"level": 1, "min_total": 21}]}')$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 10, 20) || '{"bands": [{"level": 0, "min_total": 0}, {"level": 0, "min_total": 4}]}')$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 3, 20) || '{"points": [5, 5, 5]}')$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 3, 15) || '{"points": [5, 10]}')$q$, '23514');
do $$ begin
  assert t.val($s$select count(*) from public.admin_audit_logs where action like 'exam.frame_%'$s$) = '0', 'nothing written';
end $$;

do $$
declare v_id uuid := public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 4, 8) - 'edition' - 'effective_from' - 'regulation_note' - 'points');
begin
  assert t.val(format($s$select coalesce(edition, '-') || '|' || coalesce(effective_from::text, '-') || '|' || regulation_note from public.exam_blueprints where id = %L$s$, v_id)) = '-|-|', 'the optional keys may be left out';
  perform public.fc_exams_delete_frame(v_id);
end $$;

-- 3. A new frame is a draft, the next version of its format, with one section and a scale.
do $$
declare
  v_id uuid := public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 3, 15) || '{"points": [5, 5, 5]}');
begin
  insert into t.kept values ('new', v_id);
  assert t.val(format($s$select status || '|' || version || '|' || edition from public.exam_blueprints where id = %L$s$, v_id))
    = 'draft|' || t.val($s$select max(version) from public.exam_blueprints b join public.exam_formats f on f.id = b.format_id where f.code = 'topik-ii' and f.delivery = 'pbt'$s$) || '|P4', 'draft, next version';
  assert t.val(format($s$select skill || '|' || position || '|' || question_count || '|' || max_score || '|' || points::text from public.exam_blueprint_sections where blueprint_id = %L$s$, v_id)) = 'reading|1|3|15|{5,5,5}', 'one section';
  assert t.val(format($s$select string_agg(x.level || ':' || x.min_total, ',' order by x.level) from public.exam_scoring_bands x join public.exam_scoring_scales c on c.id = x.scale_id where c.blueprint_id = %L and c.version = 1$s$, v_id)) = '0:0,1:7', 'its scale';
  assert t.val($s$select count(*) from public.admin_audit_logs where action = 'exam.frame_created'$s$) = '2', 'audited';
end $$;

-- 4. A draft is edited in place: same frame, same section (its template groups stay linked), new bands.
do $$
declare
  v_id uuid := (select id from t.kept where name = 'new');
  v_section text := t.val(format($s$select id from public.exam_blueprint_sections where blueprint_id = %L$s$, v_id));
begin
  assert public.fc_exams_save_frame(v_id, t.payload(null, 'listening', 4, 8) || '{"edition": "P4b"}') = v_id, 'the same frame';
  assert t.val(format($s$select id from public.exam_blueprint_sections where blueprint_id = %L$s$, v_id)) = v_section, 'the same section';
  assert t.val(format($s$select skill || '|' || question_count || '|' || max_score || '|' || coalesce(points::text, '-') from public.exam_blueprint_sections where blueprint_id = %L$s$, v_id)) = 'reading|4|8|-', 'the skill stays, the rest changes';
  assert t.val(format($s$select edition from public.exam_blueprints where id = %L$s$, v_id)) = 'P4b', 'the edition changes';
  assert t.val(format($s$select string_agg(x.level || ':' || x.min_total, ',' order by x.level) from public.exam_scoring_bands x join public.exam_scoring_scales c on c.id = x.scale_id where c.blueprint_id = %L$s$, v_id)) = '0:0,1:4', 'bands replaced';
  assert t.val($s$select count(*) from public.admin_audit_logs where action = 'exam.frame_updated'$s$) = '1', 'audited';
  assert public.fc_exams_save_frame(v_id, t.payload(null, 'reading', 4, 8) || '{"edition": "P4b"}') = v_id, 'saved again unchanged';
  assert t.val($s$select count(*) from public.admin_audit_logs where action = 'exam.frame_updated'$s$) = '1', 'nothing changed, nothing audited';
end $$;

-- 5. An active frame is never changed: saving it makes a draft of the next version with its template groups, and the draft exam keeps the old one.
do $$
declare
  v_seed uuid := (select id from t.kept where name = 'seed');
  v_before text := t.val(format($s$select status || '|' || s.question_count || '|' || s.duration_seconds || '|' || (select count(*) from public.exam_blueprint_groups g where g.section_id = s.id and g.active)
    from public.exam_blueprints b join public.exam_blueprint_sections s on s.blueprint_id = b.id where b.id = %L$s$, v_seed));
  v_id uuid;
begin
  v_id := public.fc_exams_save_frame(v_seed, t.payload(null, 'reading', 50, 100) || '{"duration_seconds": 4500, "edition": "83–"}');
  insert into t.kept values ('next', v_id);
  assert v_id <> v_seed, 'a new frame';
  assert t.val(format($s$select status || '|' || s.question_count || '|' || s.duration_seconds || '|' || (select count(*) from public.exam_blueprint_groups g where g.section_id = s.id and g.active)
    from public.exam_blueprints b join public.exam_blueprint_sections s on s.blueprint_id = b.id where b.id = %L$s$, v_seed)) = v_before, 'the active frame is untouched';
  assert t.val(format($s$select status || '|' || s.skill || '|' || s.duration_seconds from public.exam_blueprints b join public.exam_blueprint_sections s on s.blueprint_id = b.id where b.id = %L$s$, v_id)) = 'draft|reading|4500', 'the new version is a draft';
  assert t.val(format($s$select string_agg(g.label || '/' || g.question_count, ',' order by g.position) from public.exam_blueprint_groups g join public.exam_blueprint_sections s on s.id = g.section_id where s.blueprint_id = %L and g.active$s$, v_id))
    = t.val(format($s$select string_agg(g.label || '/' || g.question_count, ',' order by g.position) from public.exam_blueprint_groups g join public.exam_blueprint_sections s on s.id = g.section_id where s.blueprint_id = %L and g.active$s$, v_seed)), 'the template groups are copied';
  assert t.val(format($s$select blueprint_id from public.exams where id = %L$s$, (select id from t.kept where name = 'exam'))) = v_seed::text, 'the draft exam keeps its frame';
  assert t.val($s$select after ->> 'from' from public.admin_audit_logs where action = 'exam.frame_versioned'$s$) = v_seed::text, 'audited with where it came from';
end $$;

-- 6. A retired frame is not edited.
reset role;
update public.exam_blueprints set status = 'retired' where id = (select id from t.kept where name = 'new');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select t.expect_error($q$select public.fc_exams_save_frame((select id from t.kept where name = 'new'), t.payload(null, 'reading', 4, 8))$q$, '23514');
select t.expect_error($q$select public.fc_exams_save_frame('00000000-0000-4000-8000-0000000000ff', t.payload(null, 'reading', 4, 8))$q$, '22023');

-- 7. Activation checks the frame and replaces the active one of the same format, skill and edition (TPK-BPR-02); an exam made earlier keeps working.
select t.as_user('00000000-0000-4000-8000-0000000000f2');
select t.expect_error($q$select public.fc_exams_set_frame_status((select id from t.kept where name = 'next'), 'active')$q$, '42501');
select t.expect_error($q$select public.fc_exams_delete_frame((select id from t.kept where name = 'next'))$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000f1');
do $$
declare v_id uuid := public.fc_exams_save_frame(null, t.payload(t.format_id('topik-ii', 'pbt'), 'reading', 4, 8));
begin
  insert into t.kept values ('bare', v_id);
end $$;
select t.expect_error($q$select public.fc_exams_set_frame_status((select id from t.kept where name = 'bare'), 'active')$q$, '23514');
select t.expect_error($q$select public.fc_exams_set_frame_status((select id from t.kept where name = 'bare'), 'retired')$q$, '23514');
select t.expect_error($q$select public.fc_exams_set_frame_status((select id from t.kept where name = 'next'), 'paused')$q$, '23514');
do $$
declare
  v_seed uuid := (select id from t.kept where name = 'seed');
  v_next uuid := (select id from t.kept where name = 'next');
  v_other uuid := t.frame_id('topik-ii', 'pbt', 'reading', '35–64');
  v_check jsonb;
begin
  perform public.fc_exams_set_frame_status(v_next, 'active');
  assert t.val(format($s$select status from public.exam_blueprints where id = %L$s$, v_next)) = 'active', 'the new version is active';
  assert t.val(format($s$select status from public.exam_blueprints where id = %L$s$, v_seed)) = 'retired', 'the version it replaces is retired';
  assert t.val(format($s$select status from public.exam_blueprints where id = %L$s$, v_other)) = 'active', 'another edition is left alone';
  assert (select count(*) from jsonb_array_elements(public.fc_exams_list_template_frames()) x where x ->> 'blueprint_id' = v_seed::text) = 0, 'new exams no longer get the old one';
  assert (select count(*) from jsonb_array_elements(public.fc_exams_list_template_frames()) x where x ->> 'blueprint_id' = v_next::text) = 1, 'they get the new one';
  v_check := public.fc_exams_get_exam((select id from t.kept where name = 'exam')) -> 'check';
  assert not exists (select 1 from jsonb_array_elements(v_check -> 'issues') i where i ->> 'code' = 'blueprint_not_active'), 'the draft exam on the retired frame can still be published';
  assert t.val($s$select after -> 'replaced' from public.admin_audit_logs where action = 'exam.frame_status_changed'$s$) = jsonb_build_array(v_seed)::text, 'audited with the frame it replaced';
  perform public.fc_exams_set_frame_status(v_next, 'active');
  assert t.val($s$select count(*) from public.admin_audit_logs where action = 'exam.frame_status_changed'$s$) = '1', 'the same status changes nothing';
end $$;
select t.expect_error($q$select public.fc_exams_set_frame_status((select id from t.kept where name = 'seed'), 'active')$q$, '23514');
select t.expect_error($q$select public.fc_exams_create_exam('Mới', null, (select id from t.kept where name = 'seed'), null, false)$q$, '23514');

-- 7b. A frame with no edition: activation replaces the active frame with no edition of the same format and skill, and no other;
--     a draft whose scale was broken by hand is refused at activation (the sheet is checked again).
do $$
declare
  v_first uuid := public.fc_exams_save_frame(null, t.payload(t.format_id('topik-i', 'pbt'), 'listening', 4, 8) - 'edition');
  v_second uuid := public.fc_exams_save_frame(null, t.payload(t.format_id('topik-i', 'pbt'), 'listening', 4, 8) - 'edition');
  v_edition_83 uuid := t.frame_id('topik-i', 'pbt', 'listening', '83–');
  v_edition_35 uuid := t.frame_id('topik-i', 'pbt', 'listening', '35–64');
begin
  insert into t.kept values ('first-null', v_first), ('second-null', v_second);
  perform public.fc_exams_save_section_templates(t.val(format($s$select id from public.exam_blueprint_sections where blueprint_id = %L$s$, v_first))::uuid,
    jsonb_build_array(jsonb_build_object('label', 'A', 'question_count', 4, 'has_passage', false, 'question_content', 'text')));
  perform public.fc_exams_save_section_templates(t.val(format($s$select id from public.exam_blueprint_sections where blueprint_id = %L$s$, v_second))::uuid,
    jsonb_build_array(jsonb_build_object('label', 'A', 'question_count', 4, 'has_passage', false, 'question_content', 'text')));
  perform public.fc_exams_set_frame_status(v_first, 'active');
  assert t.val(format($s$select after -> 'replaced' from public.admin_audit_logs where action = 'exam.frame_status_changed' and target_id = %L$s$, v_first)) = '[]', 'nothing to replace with no edition yet';
  perform public.fc_exams_set_frame_status(v_second, 'active');
  assert t.val(format($s$select status from public.exam_blueprints where id = %L$s$, v_first)) = 'retired', 'the frame with no edition is replaced';
  assert t.val(format($s$select status from public.exam_blueprints where id = %L$s$, v_edition_83)) = 'active'
    and t.val(format($s$select status from public.exam_blueprints where id = %L$s$, v_edition_35)) = 'active', 'the frames with an edition are left alone';
  assert t.val(format($s$select after -> 'replaced' from public.admin_audit_logs where action = 'exam.frame_status_changed' and target_id = %L$s$, v_second)) = jsonb_build_array(v_first)::text, 'it names the frame it replaced';
end $$;
reset role;
update public.exam_scoring_bands set min_total = 3 where level = 0 and scale_id = (select id from public.exam_scoring_scales where blueprint_id = (select id from t.kept where name = 'bare'));
update public.exam_blueprint_sections set question_count = 4 where blueprint_id = (select id from t.kept where name = 'bare');
insert into public.exam_blueprint_groups (section_id, position, label, first_question, question_count, instruction)
select id, 1, 'A', 1, 4, '' from public.exam_blueprint_sections where blueprint_id = (select id from t.kept where name = 'bare');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000f1');
select t.expect_error($q$select public.fc_exams_set_frame_status((select id from t.kept where name = 'bare'), 'active')$q$, '23514');

-- 8. A draft frame (in use by no exam) can be deleted with its section, groups and scale; nothing else can.
select t.expect_error($q$select public.fc_exams_delete_frame((select id from t.kept where name = 'next'))$q$, '23514');
select t.expect_error($q$select public.fc_exams_delete_frame((select id from t.kept where name = 'seed'))$q$, '23514');
do $$
declare v_bare uuid := (select id from t.kept where name = 'bare');
begin
  perform public.fc_exams_delete_frame(v_bare);
  assert t.val(format($s$select count(*) from public.exam_blueprints where id = %L$s$, v_bare)) = '0', 'gone';
  assert t.val(format($s$select count(*) from public.exam_scoring_scales where blueprint_id = %L$s$, v_bare)) = '0', 'its scale too';
  assert t.val(format($s$select (before ->> 'question_count') from public.admin_audit_logs where action = 'exam.frame_deleted' and target_id = %L$s$, v_bare)) = '4', 'audited with what it was';
end $$;
select t.expect_error($q$select public.fc_exams_delete_frame((select id from t.kept where name = 'bare'))$q$, '22023');

-- 9. An exam pointing at a draft frame (only possible by hand) still reports it.
reset role;
update public.exams set blueprint_id = (select id from t.kept where name = 'new') where id = (select id from t.kept where name = 'exam');
update public.exam_blueprints set status = 'draft' where id = (select id from t.kept where name = 'new');
do $$ begin
  assert exists (select 1 from jsonb_array_elements(public.fc_exams_check_exam((select id from t.kept where name = 'exam')) -> 'issues') i where i ->> 'code' = 'blueprint_not_active'), 'a draft frame is reported';
end $$;

rollback;
