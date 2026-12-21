-- Server-side rules of the exam builder (WBS 9.4, TPK-EXM-01..03, TPK-REL-01..03, TPK-QST-03), run by scripts/test-db.sh.
--   ...a1 admin  ...a2 editor  ...a3 learner
--   sources: ...b1 self authored, ...b2 unknown licence.  media: ...c1 audio (draft until published below)
-- The frame (listening, 3 questions, 7 points) is made up for the test; the exam is written through the exam_* RPCs.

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

create function t.issue_codes(p_exam uuid) returns text[] language sql as $$
  select coalesce(array_agg(i ->> 'code' order by i ->> 'code'), '{}') from jsonb_array_elements(public.fc_exams_get_exam(p_exam) #> '{check,issues}') i
$$;

create table t.ids (name text primary key, id uuid not null);
grant all on t.ids to public;
create function t.id(p_name text) returns uuid language sql as $$ select id from t.ids where name = p_name $$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a2', 'editor');
insert into public.content_sources (id, name, license, license_note) values
  ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored', null),
  ('00000000-0000-4000-8000-0000000000b2', 'Unclear site', 'unknown', null);
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1.mp3', 'audio', 'audio/mpeg', 1000, 'talk.mp3');

-- The checks below read the tables to inspect what the RPCs wrote; section 1 proves clients have no such privilege.
grant select on public.exams, public.exam_items, public.exam_versions, public.exam_version_keys, public.questions, public.exam_scoring_scales to authenticated;

-- 1. A learner reaches nothing: no editor function, no table, least of all the answers.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_exams_list_exams()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_exams_list_exams_page()$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_get_exam(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_preview_exam(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_get_exam_version(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_create_exam('x', 'x', gen_random_uuid(), null, false)$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_get_authoring(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_publish_exam(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_check_exam(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_exams_build_snapshot(gen_random_uuid())$q$, '42501');
end $$;
reset role;
do $$ begin
  perform t.expect_error($q$set local role anon; select * from public.exam_version_keys$q$, '42501');
end $$;
reset role;
create policy t_read on public.exams for select to authenticated using (true);
create policy t_read on public.exam_items for select to authenticated using (true);
create policy t_read on public.exam_versions for select to authenticated using (true);
create policy t_read on public.exam_version_keys for select to authenticated using (true);
create policy t_read on public.questions for select to authenticated using (true);
create policy t_read on public.exam_scoring_scales for select to authenticated using (true);

-- 2. The frame: listening, 3 questions in 25 minutes, 7 points.
insert into t.ids values ('blueprint', t.test_frame('[{"skill":"listening","question_count":3,"duration_seconds":1500,"max_score":7}]', '[{"level":0,"min_total":0},{"level":1,"min_total":5}]'));

-- 3. An editor builds a draft; the check names everything that blocks publishing, and the editor cannot publish.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$
declare
  v_exam uuid; v_group uuid; v_unclear uuid; v_extra uuid; v_check jsonb;
begin
  perform t.expect_error(format($q$select public.fc_exams_create_exam('Mock', 'Mock 1', %L, 'per_group', false)$q$, t.id('blueprint')), '23514');
  perform t.expect_error($q$select public.fc_exams_create_exam('Mock', 'mock-1', gen_random_uuid(), 'per_group', false)$q$, '23503');
  perform t.expect_error(format($q$select public.fc_exams_create_exam('  ', 'mock-1', %L, 'per_group', false)$q$, t.id('blueprint')), '23514');
  v_exam := public.fc_exams_create_exam(' Mock exam ', ' Mock-1 ', t.id('blueprint'), 'per_group', false);
  assert (select code from public.exams where id = v_exam) = 'mock-1' and (select title from public.exams where id = v_exam) = 'Mock exam', 'code is lowered and trimmed, title trimmed';
  perform t.expect_error(format($q$select public.fc_exams_create_exam('Again', 'mock-1', %L, 'per_group', false)$q$, t.id('blueprint')), '23505');
  assert t.issue_codes(v_exam) = array['count_mismatch', 'no_items', 'score_mismatch'], 'an empty exam lists what it lacks: ' || array_to_string(t.issue_codes(v_exam), ',');

  -- A group with a draft file, and one from a source of unknown licence.
  v_group := public.fc_exams_save_group(v_exam, null, '{"media_id":"00000000-0000-4000-8000-0000000000c1"}');
  perform public.fc_exams_save_question(v_exam, v_group, null, '{"type":"mcq","prompt":"Listen one","points":2,"options":[{"body":"a"},{"body":"b"}],"correct":1,"explanation":"One."}');
  perform public.fc_exams_save_question(v_exam, v_group, null, '{"type":"mcq","prompt":"Listen two","points":2,"options":[{"body":"a"},{"body":"b"}],"correct":2}');
  perform public.fc_exams_save_question(v_exam, v_group, null, '{"type":"fill","prompt":"Listen three","points":3,"accepted":["word"]}');
  v_unclear := public.fc_exams_save_group(v_exam, null, '{"media_id":"00000000-0000-4000-8000-0000000000c1","source_id":"00000000-0000-4000-8000-0000000000b2"}');
  perform public.fc_exams_save_question(v_exam, v_unclear, null, '{"type":"fill","prompt":"Unclear","points":3,"accepted":["x"]}');
  v_check := public.fc_exams_get_exam(v_exam) -> 'check';
  assert t.issue_codes(v_exam) = array['count_mismatch', 'media_not_published', 'score_mismatch', 'unknown_licence'], 'every blocking issue is named: ' || array_to_string(t.issue_codes(v_exam), ',');
  assert (v_check #>> '{sections,0,actual_count}')::integer = 4 and (v_check #>> '{sections,0,actual_score}')::integer = 10, 'the section counts the questions and points';
  assert (v_check ->> 'total_seconds')::integer = 1500, 'the duration is the frame''s';
  assert jsonb_array_length(v_check -> 'items') = 2, 'groups are listed in order';

  -- Only clean groups: one issue left, the audio file is not published.
  perform public.fc_exams_delete_group(v_exam, v_unclear);
  assert t.issue_codes(v_exam) = array['media_not_published'], 'only the unpublished file remains: ' || array_to_string(t.issue_codes(v_exam), ',');
  assert (public.fc_exams_get_exam(v_exam) #>> '{check,ready}')::boolean is false, 'not ready';

  -- A question without an answer blocks too; deleted, it is simply left out.
  v_extra := public.fc_exams_save_question(v_exam, v_group, null, '{"type":"fill","prompt":"Extra","points":1}');
  assert 'answer_missing' = any (t.issue_codes(v_exam)), 'a question without an answer blocks publishing';
  perform public.fc_exams_delete_question(v_exam, v_extra);

  -- The review (TPK-EXM-04) is what would be published, with each answer beside its question for the editor.
  assert jsonb_array_length(public.fc_exams_preview_exam(v_exam) -> 'groups') = 1, 'the review holds the groups';
  assert public.fc_exams_preview_exam(v_exam) #>> '{groups,0,questions,2,ref}' = 'q3', 'questions are numbered across the exam';
  assert public.fc_exams_preview_exam(v_exam) #>> '{groups,0,questions,0,answer,correct}' = '1' and public.fc_exams_preview_exam(v_exam) #>> '{groups,0,questions,0,answer,explanation}' = 'One.', 'the review shows the answer and explanation';
  assert public.fc_exams_preview_exam(v_exam) #>> '{groups,0,questions,2,answer,correct}' = '["word"]', 'a fill answer too';
  assert public.fc_exams_preview_exam(v_exam)::text not like '%question_id%', 'no internal question id';
  assert public.fc_exams_preview_exam(v_exam) #>> '{groups,0,media,id}' = '00000000-0000-4000-8000-0000000000c1', 'the audio file is referenced';

  perform t.expect_error(format($q$select public.fc_exams_publish_exam(%L)$q$, v_exam), '42501');
  perform t.expect_error(format($q$select public.fc_exams_unpublish_exam(%L)$q$, v_exam), '42501');
  perform t.expect_error(format($q$select public.fc_exams_delete_exam(%L)$q$, v_exam), '42501');
  assert (select count(*) from public.fc_exams_list_exams()) = 1 and (select live_version from public.fc_exams_list_exams()) is null, 'the draft is listed without a live version';
  -- The paged list (admin table): the same exam, a total, state filter, search with literal wildcards, whitelisted sort.
  assert (select count(*) from public.fc_exams_list_exams_page()) = 1 and (select max(total) from public.fc_exams_list_exams_page()) = 1, 'paged list';
  assert (select count(*) from public.fc_exams_list_exams_page(p_state => 'draft')) = 1 and (select count(*) from public.fc_exams_list_exams_page(p_state => 'live')) = 0, 'a draft is not live';
  assert (select count(*) from public.fc_exams_list_exams_page(p_search => '%')) = 0, 'wildcards in the search are literal';
  assert (select count(*) from public.fc_exams_list_exams_page(p_limit => 1, p_offset => 5)) = 0, 'a page past the end is empty';
  perform t.expect_error($q$select * from public.fc_exams_list_exams_page(p_sort => 'code_asc')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_exams_list_exams_page(p_state => 'all')$q$, '22023');
  insert into t.ids values ('exam', v_exam), ('group', v_group);
end $$;

-- 4. An admin cannot publish while a file is a draft; once it is published (by the media function), the exam is published.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  perform t.expect_error(format($q$select public.fc_exams_publish_exam(%L)$q$, t.id('exam')), '23514');
  assert not exists (select 1 from public.exam_versions), 'a refused publication writes nothing';
end $$;
reset role;
update public.media_assets set status = 'published', published_at = now() where id = '00000000-0000-4000-8000-0000000000c1';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_version uuid; v_row public.exam_versions; v_keys jsonb;
begin
  v_version := public.fc_exams_publish_exam(t.id('exam'));
  select * into v_row from public.exam_versions where id = v_version;
  v_keys := (select keys from public.exam_version_keys where version_id = v_version);
  assert v_row.version = 1 and v_row.unpublished_at is null and v_row.published_by = '00000000-0000-4000-8000-0000000000a1', 'version 1 is live';
  assert v_row.total_questions = 3 and v_row.total_score = 7 and v_row.total_seconds = 1500, 'totals are recorded';
  assert v_row.scale_id = (select id from public.exam_scoring_scales where blueprint_id = t.id('blueprint')), 'the scale used is recorded';
  assert v_row.snapshot::text not like '%correct%' and cardinality(v_row.question_ids) = 3 and v_row.media_ids = array['00000000-0000-4000-8000-0000000000c1'::uuid], 'the snapshot has no answer; ids are kept beside it';
  assert v_keys #>> '{q1,correct}' = '1' and v_keys #>> '{q3,correct}' = '["word"]' and v_keys #>> '{q1,explanation}' = 'One.', 'the answers are kept apart, by ref';
  assert public.fc_exams_get_exam_version(v_version) #>> '{groups,0,questions,2,answer,correct}' = '["word"]' and (public.fc_exams_get_exam_version(v_version) #>> '{version,version}')::integer = 1, 'a published version is reviewed with its stored answers';
  assert public.fc_exams_get_exam_version(gen_random_uuid()) is null, 'an unknown version reads as null';
  assert (select status from public.exams where id = t.id('exam')) = 'published', 'the exam is published';
  assert (select live_version from public.fc_exams_list_exams()) = 1, 'the list shows the live version';
  assert (select count(*) from public.fc_exams_list_exams_page(p_state => 'live')) = 1 and (select live_version from public.fc_exams_list_exams_page()) = 1, 'the paged list shows the live version';

  -- A published exam is frozen; publishing again needs a reopen.
  perform t.expect_error(format($q$select public.fc_exams_update_exam(%L, 'Changed', 'mock-1', 'per_group', null)$q$, t.id('exam')), '23514');
  perform t.expect_error(format($q$select public.fc_exams_save_group(%L, null, '{}')$q$, t.id('exam')), '23514');
  perform t.expect_error(format($q$select public.fc_exams_publish_exam(%L)$q$, t.id('exam')), '23514');
  perform t.expect_error(format($q$select public.fc_exams_delete_group(%L, %L)$q$, t.id('exam'), t.id('group')), '23514');
  insert into t.ids values ('v1', v_version);
end $$;

-- 5. A version never changes, even for the database owner, except closing it once.
reset role;
do $$ begin
  perform t.expect_error(format($q$update public.exam_versions set snapshot = '{}' where id = %L$q$, t.id('v1')), '23514');
  perform t.expect_error(format($q$delete from public.exam_versions where id = %L$q$, t.id('v1')), '23514');
  perform t.expect_error(format($q$update public.exam_version_keys set keys = '{}' where version_id = %L$q$, t.id('v1')), '23514');
  perform t.expect_error(format($q$delete from public.exam_version_keys where version_id = %L$q$, t.id('v1')), '23514');
  -- A file of a live exam stays published (the media function's path).
  perform t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1')$q$, '23514');
end $$;

-- 6. Editing a published exam: an editor reopens it (version 1 stays live), an admin publishes version 2, which closes 1.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  perform public.fc_exams_reopen_exam(t.id('exam'));
  assert (select status from public.exams where id = t.id('exam')) = 'draft', 'reopened as a draft';
  assert (select unpublished_at from public.exam_versions where id = t.id('v1')) is null, 'the live version keeps serving learners';
  perform public.fc_exams_update_exam(t.id('exam'), 'Mock exam, second edition', 'mock-1', 'per_group', null);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_two uuid; v_question uuid;
begin
  v_two := public.fc_exams_publish_exam(t.id('exam'));
  assert (select version from public.exam_versions where id = v_two) = 2, 'the next version';
  assert (select unpublished_at from public.exam_versions where id = t.id('v1')) is not null, 'version 1 is closed';
  assert (select count(*) from public.exam_versions where exam_id = t.id('exam') and unpublished_at is null) = 1, 'one live version';
  assert (select snapshot #>> '{exam,title}' from public.exam_versions where id = t.id('v1')) = 'Mock exam', 'version 1 keeps its content';
  assert (select snapshot #>> '{exam,title}' from public.exam_versions where id = v_two) = 'Mock exam, second edition', 'version 2 has the new one';
  assert public.fc_exams_get_exam_version(t.id('v1')) #>> '{exam,title}' = 'Mock exam', 'reviewing version 1 shows version 1';

  -- TPK-QST-03: a question of a version is never deleted, even reopened as a draft; it is retired instead.
  perform public.fc_exams_reopen_exam(t.id('exam'));
  v_question := (select id from public.questions where group_id = t.id('group') order by position limit 1);
  perform public.fc_exams_delete_question(t.id('exam'), v_question);
  assert (select status from public.questions where id = v_question) = 'retired', 'retired, not deleted';
  assert (select snapshot #>> '{groups,0,questions,0,prompt}' from public.exam_versions where id = v_two) = 'Listen one', 'retiring a question does not touch the version';
  perform public.fc_exams_save_question(t.id('exam'), t.id('group'), null, '{"type":"mcq","prompt":"Listen one again","points":2,"options":[{"body":"a"},{"body":"b"}],"correct":1}');

  -- TPK-EXM-02: unpublishing stops the live version; the versions stay and the exam is a draft again.
  perform public.fc_exams_publish_exam(t.id('exam'));
  perform public.fc_exams_unpublish_exam(t.id('exam'));
  assert not exists (select 1 from public.exam_versions where exam_id = t.id('exam') and unpublished_at is null), 'no live version';
  assert (select count(*) from public.exam_versions where exam_id = t.id('exam')) = 3, 'every version is kept';
  assert (select status from public.exams where id = t.id('exam')) = 'draft', 'the exam is a draft';
  perform t.expect_error(format($q$select public.fc_exams_unpublish_exam(%L)$q$, t.id('exam')), '23514');
  perform t.expect_error(format($q$select public.fc_exams_delete_exam(%L)$q$, t.id('exam')), '23514');
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'exam.published')) = 3, 'publications are audited';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'exam.unpublished')) = 1, 'and the unpublication';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'exam.question_saved')) >= 1, 'authoring is audited';
end $$;

-- 7. A file of a closed version may be unpublished again; a draft exam that was never published is deleted; a retired
-- frame is not used for new exams.
reset role;
do $$ begin
  perform * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1');
  assert (select status from public.media_assets where id = '00000000-0000-4000-8000-0000000000c1') = 'draft', 'the file is unpublished once no live exam uses it';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_draft uuid;
begin
  v_draft := public.fc_exams_create_exam('Scratch', 'scratch', t.id('blueprint'), 'per_group', false);
  perform public.fc_exams_save_group(v_draft, null, '{}');
  perform public.fc_exams_delete_exam(v_draft);
  assert not exists (select 1 from public.exams where id = v_draft) and not exists (select 1 from public.exam_items where exam_id = v_draft), 'a never-published draft is deleted with its items';
  perform t.expect_error($q$select public.fc_exams_delete_exam(gen_random_uuid())$q$, '22023');
end $$;
reset role;
update public.exam_blueprints set status = 'retired' where id = t.id('blueprint');
set local role authenticated;
do $$ begin
  perform t.expect_error(format($q$select public.fc_exams_create_exam('Late', 'late', %L, 'per_group', false)$q$, t.id('blueprint')), '23514');
  assert not ('blueprint_not_active' = any (t.issue_codes(t.id('exam')))), 'an exam on a retired (replaced) frame can still be published (TPK-BPR-02, P4 decision 1)';
end $$;
reset role;
update public.exam_blueprints set status = 'draft' where id = t.id('blueprint');
set local role authenticated;
do $$ begin
  assert 'blueprint_not_active' = any (t.issue_codes(t.id('exam'))), 'an exam on a draft frame is reported';
end $$;

reset role;
rollback;
select 'exam-builder: ok' as result;
