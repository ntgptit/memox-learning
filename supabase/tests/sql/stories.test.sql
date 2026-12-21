-- Stories, server side (WBS 21.1; docs/product/features/stories.md ST1, ST4, ST5, ST9, ST10, STY-01..08, AC-ST01 and AC-ST11 (server)).
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 learner  ...e3 learner (other)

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
-- Saves chapter 1 as section 4 leaves it, with the given marked words on its text block (section 4b).
create function t.save_terms(terms text) returns jsonb language plpgsql as $$
begin
  return public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch1'), format('[
    {"id": "00000000-0000-4000-8000-000000000b02", "kind": "text", "text": "The sun rose.", "translations": {"900": "Mặt trời mọc."}, "terms": %s},
    {"id": "00000000-0000-4000-8000-000000000b03", "kind": "image", "asset_id": "00000000-0000-4000-8000-0000000000a2"}
  ]', terms)::jsonb);
end;
$$;
grant execute on function t.save_terms(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'other@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind)
values (900, 'xx-test', null, null, 'Test language', 'Test language', null, 9, 0, 'ltr', 'language');
insert into public.parts_of_speech (id, code, abbreviation) values (900, 'test-noun', 'tn');
insert into public.content_tags (id, kind, slug, name) values
  ('00000000-0000-4000-8000-0000000000f1', 'level', 'test-level', 'Level 1'),
  ('00000000-0000-4000-8000-0000000000f2', 'topic', 'test-topic', 'Daily life');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now()),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a2.webp', 'image', 'image/webp', 1000, 'draft.webp', 'draft', null),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000000a3.mp3', 'audio', 'audio/mpeg', 1000, 'sound.mp3', 'published', now());
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, owner_user_id) values
  ('00000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-0000000000a4.webp', 'image', 'image/webp', 1000, 'mine.webp', '00000000-0000-4000-8000-0000000000e2');

create table t.ids (name text primary key, id uuid);
grant all on t.ids to public;

-- 1. Only content editors author stories (ST1).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error($q$select public.fc_stories_save_story(null, 'Story', '', null, 5::smallint, null, null, false, false, null)$q$, '42501');
select t.expect_error($q$select public.fc_stories_list_stories_editor(null, null, 10, 0)$q$, '42501');

-- 2. Saving validates images, tags and languages; a learnable story needs a translation language (STY-05).
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_error($q$select public.fc_stories_save_story(null, 'Story', '', '00000000-0000-4000-8000-0000000000a3', 5::smallint, null, null, false, false, null)$q$, '23503');
select t.expect_error($q$select public.fc_stories_save_story(null, 'Story', '', '00000000-0000-4000-8000-0000000000a4', 5::smallint, null, null, false, false, null)$q$, '23503');
select t.expect_error($q$select public.fc_stories_save_story(null, 'Story', '', null, 5::smallint, null, '00000000-0000-4000-8000-0000000000f2', false, false, null)$q$, '23503');
select t.expect_error($q$select public.fc_stories_save_story(null, 'Story', '', null, 5::smallint, null, null, true, false, null)$q$, '23514');
select t.expect_error($q$select public.fc_stories_save_story(null, 'Story', '', null, 5::smallint, array[5]::smallint[], null, false, false, null)$q$, '23514');
select t.expect_error($q$select public.fc_stories_save_story(null, '   ', '', null, 5::smallint, null, null, false, false, null)$q$, '23514');
insert into t.ids values ('story', public.fc_stories_save_story(null, '  Hello  ', 'A story', '00000000-0000-4000-8000-0000000000a2', 5::smallint, array[900]::smallint[],
  '00000000-0000-4000-8000-0000000000f1', true, false, array['00000000-0000-4000-8000-0000000000f2']::uuid[]));
do $$
declare r jsonb := public.fc_stories_get_story_editor((select id from t.ids where name = 'story'));
begin
  assert r -> 'story' ->> 'title' = 'Hello', 'the title is trimmed';
  assert r -> 'story' ->> 'status' = 'draft', 'a new story is a draft (STY-01)';
  assert jsonb_array_length(r -> 'story' -> 'tag_ids') = 1, 'tags are saved';
  assert not (r -> 'story' ? 'created_by'), 'the editor view does not carry the author id';
end $$;

-- 3. Chapters: added at the end, renamed, moved; a story publishes before any of its chapters (STY-01).
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'story'), 'One'));
insert into t.ids values ('ch2', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'story'), 'Two'));
insert into t.ids values ('ch3', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'story'), 'Three'));
select public.fc_stories_move_chapter((select id from t.ids where name = 'ch3'), 1);
do $$
declare r jsonb := public.fc_stories_get_story_editor((select id from t.ids where name = 'story'));
begin
  assert (select string_agg(c ->> 'title', ',' order by (c ->> 'position')::int) from jsonb_array_elements(r -> 'chapters') c) = 'Three,One,Two',
    'move puts the chapter at the position and shifts the others (STY-04)';
end $$;
select public.fc_stories_move_chapter((select id from t.ids where name = 'ch3'), 99);
select t.expect_error(format($q$select public.fc_stories_set_chapter_status(%L, 'published')$q$, (select id from t.ids where name = 'ch1')), '23514');
do $$
declare
  v_bare uuid := public.fc_stories_save_story(null, 'Bare', '', '00000000-0000-4000-8000-0000000000a1', 5::smallint, null, null, false, false, null);
  v_draft_chapter uuid := public.fc_stories_save_chapter(null, v_bare, 'Draft only');
begin
  perform public.fc_stories_set_story_status(v_bare, 'published');
  assert (select status from public.stories where id = v_bare) = 'published', 'a story publishes without a published chapter (STY-01, owner 2026-12-12)';
  perform public.fc_stories_delete_chapter(v_draft_chapter);
  perform public.fc_stories_delete_story(v_bare);
end $$;

-- 4. Chapter content: blocks are validated, ids stay stable, blocks left out are soft-deleted (ST9, ST10, STY-06).
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "poem", "text": "x"}]')$q$,
  (select id from t.ids where name = 'ch1')), '22023');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "abc", "marks": [{"type": "bold", "start": 2, "length": 5}]}]')$q$,
  (select id from t.ids where name = 'ch1')), '22023');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "a"}, {"id": "00000000-0000-4000-8000-000000000b01", "kind": "divider"}]')$q$,
  (select id from t.ids where name = 'ch1')), '22023');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "image", "asset_id": "00000000-0000-4000-8000-0000000000a3"}]')$q$,
  (select id from t.ids where name = 'ch1')), '23503');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "%s"}]')$q$,
  (select id from t.ids where name = 'ch1'), repeat('x', 5001)), '22023');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "a", "translations": {"900": "%s"}}]')$q$,
  (select id from t.ids where name = 'ch1'), repeat('x', 5001)), '22023');
do $$
declare r jsonb;
begin
  r := public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch1'), '[
    {"id": "00000000-0000-4000-8000-000000000b01", "kind": "heading", "text": "Morning", "translations": {"900": "Buổi sáng"}},
    {"id": "00000000-0000-4000-8000-000000000b02", "kind": "text", "text": "The sun rose over the hill.", "marks": [{"type": "italic", "start": 4, "length": 3}], "translations": {"900": "  "}},
    {"id": "00000000-0000-4000-8000-000000000b03", "kind": "image", "asset_id": "00000000-0000-4000-8000-0000000000a2", "caption": "  "},
    {"id": "00000000-0000-4000-8000-000000000b04", "kind": "divider"}
  ]');
  assert (r ->> 'blocks')::int = 4 and (r ->> 'words')::int = 7, 'saving returns the block and word counts';
  assert (r ->> 'translated')::int = 1, 'a blank translation leaves the paragraph untranslated (STY-50)';
  r := public.fc_stories_get_chapter_editor((select id from t.ids where name = 'ch1'));
  assert (r ->> 'is_learnable')::boolean, 'the editor knows the story takes translations';
  assert r -> 'blocks' -> 0 -> 'translations' ->> '900' = 'Buổi sáng' and r -> 'blocks' -> 1 -> 'translations' = '{}'::jsonb, 'the editor reads each translation';
  assert r -> 'blocks' -> 1 -> 'marks' -> 0 ->> 'type' = 'italic', 'marks are kept';
  assert r -> 'blocks' -> 2 ->> 'caption' is null, 'a blank caption is stored as none';
  -- Drop the heading and reorder: the remaining ids keep their rows.
  r := public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch1'), '[
    {"id": "00000000-0000-4000-8000-000000000b02", "kind": "text", "text": "The sun rose.", "translations": {"900": "Mặt trời mọc."}},
    {"id": "00000000-0000-4000-8000-000000000b03", "kind": "image", "asset_id": "00000000-0000-4000-8000-0000000000a2"}
  ]');
end $$;
reset role;
do $$ begin
  assert (select deleted_at is not null from public.story_paragraphs where id = '00000000-0000-4000-8000-000000000b01'), 'a dropped block is soft-deleted (ST10)';
  assert (select "position" from public.story_paragraphs where id = '00000000-0000-4000-8000-000000000b02') = 1, 'positions follow the new order';
  assert (select word_count from public.story_chapters where id = (select id from t.ids where name = 'ch1')) = 3, 'the word count is recounted';
  assert (select deleted_at is not null from public.story_paragraph_translations where paragraph_id = '00000000-0000-4000-8000-000000000b01'),
    'the translation of a dropped block is soft-deleted too';
  assert (select body from public.story_paragraph_translations where paragraph_id = '00000000-0000-4000-8000-000000000b02' and deleted_at is null) = 'Mặt trời mọc.',
    'a translation is added on a later save';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b02", "kind": "divider"}]')$q$,
  (select id from t.ids where name = 'ch2')), '22023');
-- A chapter takes any number of blocks (STY-06, owner 2026-12-12): no block-count setting is left.
do $$
declare r jsonb;
begin
  r := public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch2'),
    (select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'kind', 'text', 'text', 'Line ' || n)) from generate_series(1, 3000) as n));
  assert (r ->> 'blocks')::int = 3000, 'a chapter of 3000 blocks is saved';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.app_settings where key = 'stories.max_paragraphs'), 'the block-count setting is gone';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');

-- 4b. Manual marked words (STY-60, STY-61): ranges inside the text, not overlapping, each with a meaning; saved with the blocks.
select t.expect_error($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000d1", "start": 10, "length": 5, "meanings": {"900": "x"}}]')$q$, '22023');
select t.expect_error($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000d1", "start": 4, "length": 3, "meanings": {"900": "  "}}]')$q$, '22023');
select t.expect_error($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000d1", "start": 4, "length": 3, "meanings": {"900": "a"}},
  {"id": "00000000-0000-4000-8000-0000000000d2", "start": 6, "length": 4, "meanings": {"900": "b"}}]')$q$, '22023');
do $$
declare r jsonb;
begin
  r := t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000d1", "start": 4, "length": 3, "meanings": {"900": " mặt trời "}, "part_of_speech_id": 900, "note": "sun"},
    {"id": "00000000-0000-4000-8000-0000000000d2", "start": 8, "length": 4, "meanings": {"900": "mọc"}, "needs_review": true},
    {"id": "00000000-0000-4000-8000-0000000000d3", "start": 0, "length": 3, "meanings": {"900": "cái"}}]');
  assert (r ->> 'terms')::int = 3, 'saving returns the term count';
  -- Dropping d3 from the list soft-deletes it.
  r := t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000d1", "start": 4, "length": 3, "meanings": {"900": "mặt trời"}, "part_of_speech_id": 900, "note": "sun"},
    {"id": "00000000-0000-4000-8000-0000000000d2", "start": 8, "length": 4, "meanings": {"900": "mọc"}, "needs_review": true}]');
  r := public.fc_stories_get_chapter_editor((select id from t.ids where name = 'ch1'));
  assert jsonb_array_length(r -> 'blocks' -> 0 -> 'terms') = 2, 'the editor reads the live terms, the one waiting for review too';
  assert r -> 'blocks' -> 0 -> 'terms' -> 0 -> 'meanings' ->> '900' = 'mặt trời' and (r -> 'blocks' -> 0 -> 'terms' -> 1 ->> 'needs_review')::boolean,
    'meanings are trimmed and the review flag kept';
end $$;
reset role;
do $$ begin
  assert (select deleted_at is not null from public.story_glossary_terms where id = '00000000-0000-4000-8000-0000000000d3'), 'a term left out is soft-deleted';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');

-- 5. Publishing needs the images published first (ST4); then the chapter, then the story. First publish returns true, a republish false (STY-02).
select t.expect_error(format($q$select public.fc_stories_set_chapter_status(%L, 'published')$q$, (select id from t.ids where name = 'ch1')), '23514');
reset role;
update public.media_assets set status = 'published', published_at = now() where id = '00000000-0000-4000-8000-0000000000a2';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  assert public.fc_stories_set_chapter_status((select id from t.ids where name = 'ch1'), 'published'), 'first publish returns true';
  perform public.fc_stories_set_chapter_status((select id from t.ids where name = 'ch1'), 'hidden');
  assert not public.fc_stories_set_chapter_status((select id from t.ids where name = 'ch1'), 'published'), 'a republish returns false';
end $$;
select t.expect_error(format($q$select public.fc_stories_set_chapter_status(%L, 'draft')$q$, (select id from t.ids where name = 'ch1')), '23514');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[]')$q$, (select id from t.ids where name = 'ch1')), '23514');
select public.fc_stories_set_story_status((select id from t.ids where name = 'story'), 'published');
select t.expect_error(format($q$select public.fc_stories_set_story_status(%L, 'draft')$q$, (select id from t.ids where name = 'story')), '23514');
-- A published story needs no cover: without one it shows its default picture (STY-01, owner 2026-12-12; ADR 0009).
do $$ begin
  perform public.fc_stories_save_story((select id from t.ids where name = 'story'), 'Hello', '', null, 5::smallint, array[900]::smallint[], null, true, false, null);
  perform public.fc_stories_set_story_status((select id from t.ids where name = 'story'), 'hidden');
  perform public.fc_stories_set_story_status((select id from t.ids where name = 'story'), 'published');
  assert (public.fc_stories_get_story_editor((select id from t.ids where name = 'story')) -> 'story' ->> 'cover_asset_id') is null, 'the cover is removed';
  perform public.fc_stories_save_story((select id from t.ids where name = 'story'), 'Hello', '', '00000000-0000-4000-8000-0000000000a2', 5::smallint, array[900]::smallint[], null, true, false, null);
end $$;

-- 6. Learners see only published chapters of published stories, directly and through the reading RPC (STY-03, AC-ST01, AC-ST11).
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$
declare r jsonb;
begin
  assert (select count(*) from public.stories) = 1, 'the published story is visible';
  assert (select count(*) from public.story_chapters) = 1, 'only the published chapter is visible';
  assert (select count(*) from public.story_paragraphs) = 2, 'only paragraphs of the published chapter, not the soft-deleted one';
  assert (select count(*) from public.story_paragraph_translations) = 1, 'only live translations of the published chapter are visible';
  r := public.fc_stories_get_chapter((select id from t.ids where name = 'ch1'));
  assert jsonb_array_length(r -> 'paragraphs') = 2, 'the reading RPC returns the live paragraphs';
  assert r -> 'paragraphs' -> 0 ->> 'translation' = 'Mặt trời mọc.', 'the reading RPC returns the translations (STY-51)';
  assert (select count(*) from public.story_glossary_terms) = 1, 'learners see only live, reviewed terms (STY-61)';
  assert jsonb_array_length(r -> 'paragraphs' -> 0 -> 'terms') = 1, 'the reading RPC returns the reviewed terms';
  assert r -> 'paragraphs' -> 0 -> 'terms' -> 0 ->> 'part_of_speech' = 'tn' and not (r -> 'paragraphs' -> 0 -> 'terms' -> 0 ? 'note'),
    'with the part of speech and without the editor note (STY-65)';
end $$;
select t.expect_error(format($q$select public.fc_stories_get_chapter(%L)$q$, (select id from t.ids where name = 'ch2')), '22023');
select t.expect_error(format($q$insert into public.stories (title, text_language_id) values ('Mine', 5)$q$), '42501');
select t.expect_error(format($q$update public.story_chapters set title = 'x' where id = %L$q$, (select id from t.ids where name = 'ch1')), '42501');
select t.expect_error($q$update public.story_paragraph_translations set body = 'x'$q$, '42501');
select t.as_user('');
select t.expect_error(format($q$select public.fc_stories_get_chapter(%L)$q$, (select id from t.ids where name = 'ch1')), '42501');

-- 7. Library and reading position: a learner writes only their own rows; the position only through fc_stories_save_reading_position (STY-17).
select t.as_user('00000000-0000-4000-8000-0000000000e2');
insert into public.user_story_library (user_id, story_id) values ('00000000-0000-4000-8000-0000000000e2', (select id from t.ids where name = 'story'));
select public.fc_stories_save_reading_position((select id from t.ids where name = 'story'), (select id from t.ids where name = 'ch1'),
  '00000000-0000-4000-8000-000000000b02', 0, 2, 0.5, '[]'::jsonb, now());
select t.expect_error(format($q$insert into public.user_story_library (user_id, story_id) values ('00000000-0000-4000-8000-0000000000e3', %L)$q$,
  (select id from t.ids where name = 'story')), '42501');
select t.expect_error(format($q$delete from public.user_story_library$q$), '42501');
select t.expect_error(format($q$update public.user_story_progress set ratio = 0.7$q$), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin
  assert (select count(*) from public.user_story_library) = 0, 'another learner does not see the library';
  assert (select count(*) from public.user_story_progress) = 0, 'another learner does not see the position';
end $$;

-- 8. A file a published story shows cannot be unpublished or deleted (ST4).
reset role;
select t.expect_error($q$update public.media_assets set status = 'draft', published_at = null where id = '00000000-0000-4000-8000-0000000000a2'$q$, '23514');
select t.expect_error($q$select public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a2')$q$, '23514');

-- 9. Deleting: a chapter learners saw is soft-deleted and the rest renumbered; a never-published one goes for good (STY-08).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_delete_chapter((select id from t.ids where name = 'ch2'));
select public.fc_stories_save_story((select id from t.ids where name = 'story'), 'Hello', '', '00000000-0000-4000-8000-0000000000a1', 5::smallint, array[900]::smallint[], null, true, true, null);
reset role;
do $$ begin
  assert not exists (select 1 from public.story_chapters where id = (select id from t.ids where name = 'ch2')), 'a never-published chapter is deleted for good';
  assert (select string_agg(title || ':' || "position", ',' order by "position") from public.story_chapters where deleted_at is null) = 'One:1,Three:2',
    'positions stay contiguous';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('draft_story', public.fc_stories_save_story(null, 'Draft', '', null, 5::smallint, null, null, false, false, null));
select public.fc_stories_delete_story((select id from t.ids where name = 'draft_story'));
select public.fc_stories_delete_story((select id from t.ids where name = 'story'));
reset role;
do $$ begin
  assert not exists (select 1 from public.stories where id = (select id from t.ids where name = 'draft_story')), 'a never-published story is deleted for good';
  assert (select deleted_at is not null and status = 'hidden' from public.stories where id = (select id from t.ids where name = 'story')), 'a published story is soft-deleted';
  assert exists (select 1 from public.user_story_library where story_id = (select id from t.ids where name = 'story')), 'library rows survive a soft delete';
  assert (select count(*) from public.admin_audit_logs where action like 'content.story%') >= 10, 'authoring is audited (STY-07)';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert (select count(*) from public.stories) = 0, 'a deleted story leaves the catalogue';
end $$;

-- 10. is_visible (sync streams, WBS 21.2) follows the chapter and its story: a published chapter of a draft or hidden story is not visible (AC-ST11).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('vis_story', public.fc_stories_save_story(null, 'Visible', '', '00000000-0000-4000-8000-0000000000a1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('vis_ch', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'vis_story'), 'Only'));
select public.fc_stories_save_chapter_content((select id from t.ids where name = 'vis_ch'), '[{"id": "00000000-0000-4000-8000-000000000c01", "kind": "text", "text": "Hi"}]');
select public.fc_stories_set_chapter_status((select id from t.ids where name = 'vis_ch'), 'published');
reset role;
do $$ begin
  assert not (select is_visible from public.story_chapters where id = (select id from t.ids where name = 'vis_ch')), 'a published chapter of a draft story is not visible';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_story_status((select id from t.ids where name = 'vis_story'), 'published');
reset role;
do $$ begin
  assert (select is_visible from public.story_chapters where id = (select id from t.ids where name = 'vis_ch')), 'publishing the story shows its published chapters';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_story_status((select id from t.ids where name = 'vis_story'), 'hidden');
reset role;
do $$ begin
  assert not (select is_visible from public.story_chapters where id = (select id from t.ids where name = 'vis_ch')), 'hiding the story hides its chapters';
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_story_status((select id from t.ids where name = 'vis_story'), 'published');
select public.fc_stories_set_chapter_status((select id from t.ids where name = 'vis_ch'), 'hidden');
reset role;
do $$ begin
  assert not (select is_visible from public.story_chapters where id = (select id from t.ids where name = 'vis_ch')), 'hiding the chapter hides it';
end $$;

-- 11. Publishing every draft chapter at once: drafts with content go out in one call, empty ones are skipped and counted, hidden ones stay hidden (owner 2026-12-12).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error(format($q$select public.fc_stories_publish_draft_chapters(%L)$q$, (select id from t.ids where name = 'vis_story')), '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$
declare
  v_story uuid := public.fc_stories_save_story(null, 'Bulk', '', null, 5::smallint, null, null, false, false, null);
  v_full_one uuid := public.fc_stories_save_chapter(null, v_story, 'Full one');
  v_empty uuid := public.fc_stories_save_chapter(null, v_story, 'Empty');
  v_full_two uuid := public.fc_stories_save_chapter(null, v_story, 'Full two');
  v_hidden uuid := public.fc_stories_save_chapter(null, v_story, 'Hidden');
  r jsonb;
begin
  perform public.fc_stories_save_chapter_content(v_full_one, '[{"id": "00000000-0000-4000-8000-000000000d01", "kind": "text", "text": "One"}]');
  perform public.fc_stories_save_chapter_content(v_full_two, '[{"id": "00000000-0000-4000-8000-000000000d02", "kind": "text", "text": "Two"}]');
  perform public.fc_stories_save_chapter_content(v_hidden, '[{"id": "00000000-0000-4000-8000-000000000d03", "kind": "text", "text": "Three"}]');
  perform public.fc_stories_set_chapter_status(v_hidden, 'hidden');
  r := public.fc_stories_publish_draft_chapters(v_story);
  assert r = '{"published": 2, "skipped": 1}'::jsonb, format('two drafts published, the empty one skipped: %s', r);
  assert (select string_agg((c ->> 'title') || ':' || (c ->> 'status'), ',' order by (c ->> 'position')::int)
    from jsonb_array_elements(public.fc_stories_get_story_editor(v_story) -> 'chapters') c) = 'Full one:published,Empty:draft,Full two:published,Hidden:hidden',
    'drafts with content are published, the empty one stays a draft, the hidden one stays hidden';
  r := public.fc_stories_publish_draft_chapters(v_story);
  assert r = '{"published": 0, "skipped": 1}'::jsonb, format('a second run publishes nothing new: %s', r);
end $$;
reset role;

rollback;
select 'stories: ok' as result;
