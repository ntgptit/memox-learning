-- The picture a user chooses from the default set of 30 (WBS 24.N5, ADR 0008, ADR 0009): the column illustration_key on decks, classes and
-- stories, the two RPCs that set it for a class and a story, and the reads that return it. Run by scripts/test-db.sh with every migration applied.
--   ...71 deck owner   ...72 another learner   ...73 teacher A   ...74 teacher B   ...75 learner of the class   ...76 content editor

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
create function t.as_user(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, true) $$;
grant execute on function t.as_user(text) to public;
create table t.ids (name text primary key, id uuid, code text);
grant all on t.ids to public;
create function t.id(p text) returns uuid language sql stable as $$ select id from t.ids where name = p $$;
grant execute on function t.id(text) to public;
create function t.audits(p_story uuid) returns bigint language sql security definer as $$
  select count(*) from public.admin_audit_logs where action = 'content.story_updated' and target_id = p_story::text
$$;
grant execute on function t.audits(uuid) to public;

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language')
on conflict (id) do nothing;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000071', 'deck-owner@example.test'),
  ('00000000-0000-4000-8000-000000000072', 'other@example.test'),
  ('00000000-0000-4000-8000-000000000073', 'teacher-a@example.test'),
  ('00000000-0000-4000-8000-000000000074', 'teacher-b@example.test'),
  ('00000000-0000-4000-8000-000000000075', 'learner@example.test'),
  ('00000000-0000-4000-8000-000000000076', 'editor@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-000000000073', 'teacher'),
  ('00000000-0000-4000-8000-000000000074', 'teacher'),
  ('00000000-0000-4000-8000-000000000076', 'editor');
insert into public.user_profiles (user_id, display_name) values ('00000000-0000-4000-8000-000000000075', 'Lan');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000007a1', '00000000-0000-4000-8000-0000000007a1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());

-- 1. The range check: 1 and 30 and null pass, 0 and 31 are refused (23514); classes and stories are checked through their RPCs below.
do $$
declare owner uuid := '00000000-0000-4000-8000-000000000071';
begin
  insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name, illustration_key) values
    ('00000000-0000-4000-8000-0000000007d1', owner, 1, 2, 'Một', 1),
    ('00000000-0000-4000-8000-0000000007d2', owner, 1, 2, 'Ba mươi', 30),
    ('00000000-0000-4000-8000-0000000007d3', owner, 1, 2, 'Mặc định', null);
  perform t.expect_error(format('insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name, illustration_key) values (gen_random_uuid(), %L, 1, 2, %L, 0)', owner, 'x'), '23514');
  perform t.expect_error(format('insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name, illustration_key) values (gen_random_uuid(), %L, 1, 2, %L, 31)', owner, 'x'), '23514');
  assert (select count(*) from pg_constraint where conname in
    ('decks_illustration_key_range_check', 'classes_illustration_key_range_check', 'stories_illustration_key_range_check')) = 3, 'named checks';
end $$;

-- Supabase grants every public table to authenticated by default and the test database does not (database-conventions skill): grant what
-- PostgREST uses for decks, so RLS decks_owner_all is what decides below.
grant select, insert, update, delete on public.decks to authenticated;

-- 2. Decks are written by their owner through PowerSync (PostgREST under RLS decks_owner_all): the owner sets and clears the key; another
--    learner neither sees nor changes the row.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000071');
do $$
declare n int;
begin
  -- The PATCH of a deck that only changes its picture: one column, the rest untouched.
  update public.decks set illustration_key = 12 where id = '00000000-0000-4000-8000-0000000007d3';
  get diagnostics n = row_count;
  assert n = 1, 'the owner updates the picture';
  assert (select illustration_key from public.decks where id = '00000000-0000-4000-8000-0000000007d3') = 12, 'the picture is stored';
  assert (select first_name from public.decks where id = '00000000-0000-4000-8000-0000000007d3') = 'Mặc định', 'the name is untouched';
  update public.decks set illustration_key = null where id = '00000000-0000-4000-8000-0000000007d1';
  assert (select illustration_key from public.decks where id = '00000000-0000-4000-8000-0000000007d1') is null, 'back to the default';
end $$;
select t.as_user('00000000-0000-4000-8000-000000000072');
do $$
declare n int;
begin
  update public.decks set illustration_key = 5 where id = '00000000-0000-4000-8000-0000000007d2';
  get diagnostics n = row_count;
  assert n = 0, 'another learner changes nothing';
  assert not exists (select 1 from public.decks where id = '00000000-0000-4000-8000-0000000007d2'), 'another learner does not see the deck';
end $$;
reset role;
do $$ begin
  assert (select illustration_key from public.decks where id = '00000000-0000-4000-8000-0000000007d2') = 30, 'the picture of the owner stays';
end $$;

-- 3. Classes: the teacher who manages the class sets and clears the picture through fc_classes_set_class_illustration; the payload, the
--    teacher's lists and the learner's list carry it.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000073');
insert into t.ids (name, id) select 'class', (public.fc_classes_create_class('Lớp minh hoạ') ->> 'id')::uuid;
do $$
declare v jsonb;
begin
  assert public.fc_classes_get_class(t.id('class')) -> 'illustration_key' = 'null'::jsonb, 'a new class has no picture';
  v := public.fc_classes_set_class_illustration(t.id('class'), 4::smallint);
  assert (v ->> 'illustration_key')::int = 4, 'the payload carries the picture';
  assert (v ->> 'name') = 'Lớp minh hoạ', 'the rest of the payload is the teacher payload';
  assert (public.fc_classes_get_class(t.id('class')) ->> 'illustration_key')::int = 4, 'fc_classes_get_class';
  assert (select (c ->> 'illustration_key')::int from jsonb_array_elements(public.fc_classes_list_my_teaching_classes()) c
          where (c ->> 'id')::uuid = t.id('class')) = 4, 'fc_classes_list_my_teaching_classes';
  assert (public.fc_classes_update_class(t.id('class'), 'Lớp minh hoạ 2') ->> 'illustration_key')::int = 4, 'saving the name keeps the picture';
end $$;
select t.expect_error(format('select public.fc_classes_set_class_illustration(%L, 31::smallint)', t.id('class')), '23514');
select t.expect_error(format('select public.fc_classes_set_class_illustration(%L, 0::smallint)', t.id('class')), '23514');
-- A teacher who does not manage the class (C7 iv).
select t.as_user('00000000-0000-4000-8000-000000000074');
select t.expect_error(format('select public.fc_classes_set_class_illustration(%L, 5::smallint)', t.id('class')), '42501');
-- A learner of the class sees the picture in their list.
reset role;
update t.ids set code = (select join_code from public.classes where id = t.id('class')) where name = 'class';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000075');
select public.fc_classes_join_class_by_code((select code from t.ids where name = 'class'));
do $$ begin
  assert (select (c ->> 'illustration_key')::int from jsonb_array_elements(public.fc_classes_list_my_classes()) c
          where (c ->> 'id')::uuid = t.id('class')) = 4, 'fc_classes_list_my_classes';
end $$;
select t.expect_error(format('select public.fc_classes_set_class_illustration(%L, 5::smallint)', t.id('class')), '42501');
-- Back to the default, then the archived class is refused like every other write.
select t.as_user('00000000-0000-4000-8000-000000000073');
do $$ begin
  assert public.fc_classes_set_class_illustration(t.id('class'), null) -> 'illustration_key' = 'null'::jsonb, 'null puts the class back on the default';
end $$;
select public.fc_classes_set_class_archived(t.id('class'), true);
select t.expect_error(format('select public.fc_classes_set_class_illustration(%L, 5::smallint)', t.id('class')), '23514');

-- 4. Stories: a content editor sets the picture through fc_stories_set_story_illustration (audited); the editor's reads carry it.
select t.as_user('00000000-0000-4000-8000-000000000076');
insert into t.ids (name, id) select 'story', public.fc_stories_save_story(null, 'Truyện minh hoạ', '', null, 1::smallint, array[2]::smallint[], null, false, false, null);
do $$
declare v_before bigint := t.audits(t.id('story'));
begin
  perform public.fc_stories_set_story_illustration(t.id('story'), 9::smallint);
  assert t.audits(t.id('story')) = v_before + 1, 'setting the picture is audited';
  assert (public.fc_stories_get_story_editor(t.id('story')) -> 'story' ->> 'illustration_key')::int = 9, 'fc_stories_get_story_editor';
  assert (select (s ->> 'illustration_key')::int from jsonb_array_elements(public.fc_stories_list_stories_editor(null, null, 50, 0) -> 'items') s
          where (s ->> 'id')::uuid = t.id('story')) = 9, 'fc_stories_list_stories_editor';
  perform public.fc_stories_save_story(t.id('story'), 'Truyện minh hoạ 2', '', null, 1::smallint, array[2]::smallint[], null, false, false, null);
  assert (public.fc_stories_get_story_editor(t.id('story')) -> 'story' ->> 'illustration_key')::int = 9, 'saving the story keeps the picture';
end $$;
select t.expect_error(format('select public.fc_stories_set_story_illustration(%L, 31::smallint)', t.id('story')), '23514');
select t.expect_error($q$select public.fc_stories_set_story_illustration('00000000-0000-4000-8000-0000000007ff', 3::smallint)$q$, '22023');
select t.as_user('00000000-0000-4000-8000-000000000075');
select t.expect_error(format('select public.fc_stories_set_story_illustration(%L, 3::smallint)', t.id('story')), '42501');
-- A published story (C7 v): the editor still changes its picture, and a learner reads it from the catalogue rows (stream global_story_catalogue).
reset role;
update public.stories set status = 'published', cover_asset_id = '00000000-0000-4000-8000-0000000007a1', first_published_at = now() where id = t.id('story');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-000000000076');
select public.fc_stories_set_story_illustration(t.id('story'), 21::smallint);
select t.as_user('00000000-0000-4000-8000-000000000075');
do $$ begin
  assert (select illustration_key from public.stories where id = t.id('story')) = 21, 'a learner reads the picture of a published story';
end $$;
-- A deleted story is unknown.
select t.as_user('00000000-0000-4000-8000-000000000076');
select public.fc_stories_delete_story(t.id('story'));
select t.expect_error(format('select public.fc_stories_set_story_illustration(%L, 3::smallint)', t.id('story')), '22023');

-- 5. Both RPCs are for signed-in users only.
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'public.fc_classes_set_class_illustration(uuid, smallint)', 'execute'), 'anon cannot set a class picture';
  assert not has_function_privilege('anon', 'public.fc_stories_set_story_illustration(uuid, smallint)', 'execute'), 'anon cannot set a story picture';
  assert has_function_privilege('authenticated', 'public.fc_classes_set_class_illustration(uuid, smallint)', 'execute'), 'authenticated calls the class RPC';
  assert has_function_privilege('authenticated', 'public.fc_stories_set_story_illustration(uuid, smallint)', 'execute'), 'authenticated calls the story RPC';
end $$;

rollback;
select 'illustration-key: ok' as result;
