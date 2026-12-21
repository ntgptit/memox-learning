-- A story's translation languages and the translations per language (WBS 25.1; docs/product/features/stories-multilingual.md STY-70..STY-73, STY-77).
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor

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
create table t.ids (name text primary key, id uuid);
grant all on t.ids to public;
create function t.id(p_name text) returns uuid language sql as $$ select id from t.ids where name = p_name $$;
grant execute on function t.id(text) to public;
-- Saves the story (created on the first call) with the given translation languages.
create function t.save_story(langs text, learnable boolean default true) returns uuid language sql as $$
  select public.fc_stories_save_story(t.id('story'), 'Langs', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, langs::smallint[],
    null, learnable, false, null)
$$;
grant execute on function t.save_story(text, boolean) to public;
-- Saves chapter ch1 as one text block carrying the given translations object.
create function t.save_block(translations text) returns jsonb language sql as $$
  select public.fc_stories_save_chapter_content(t.id('ch1'), format('[
    {"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "학교에 가다", "translations": %s}
  ]', translations)::jsonb)
$$;
grant execute on function t.save_block(text) to public;
-- Saves chapter ch1 as two text blocks: the first translated and without manual words, the second carrying the given manual words.
create function t.save_terms(terms text) returns jsonb language sql as $$
  select public.fc_stories_save_chapter_content(t.id('ch1'), format('[
    {"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "학교에 가다", "translations": {"900": "a", "901": "b"}},
    {"id": "00000000-0000-4000-8000-000000000b02", "kind": "text", "text": "나무 바다", "terms": %s}
  ]', terms)::jsonb)
$$;
grant execute on function t.save_terms(text) to public;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind) values
  (900, 'xx-test', null, null, 'Lang 900', 'Lang 900', null, 9, 0, 'ltr', 'language'),
  (901, 'xy-test', null, null, 'Lang 901', 'Lang 901', null, 9, 0, 'ltr', 'language'),
  (902, 'xz-test', null, null, 'Lang 902', 'Lang 902', null, 9, 0, 'ltr', 'language'),
  (903, 'xw-test', null, null, 'Lang 903', 'Lang 903', null, 9, 0, 'ltr', 'language');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into public.content_sources (id, name, url, license) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'https://example.test/team', 'self_authored');
-- Korean (5) to three test languages: A to 900, B to 901, C to 902.
insert into public.curated_decks (id, first_language_id, second_language_id, first_name, source_id, status, published_at) values
  ('00000000-0000-4000-8000-0000000000da', 5, 900, 'A', '00000000-0000-4000-8000-0000000000b1', 'published', now()),
  ('00000000-0000-4000-8000-0000000000db', 5, 901, 'B', '00000000-0000-4000-8000-0000000000b1', 'published', now()),
  ('00000000-0000-4000-8000-0000000000dc', 5, 902, 'C', '00000000-0000-4000-8000-0000000000b1', 'published', now());
insert into public.curated_cards (id, deck_id, "position", first_text, first_transcription, second_text) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000da', 1, '학교', null, 'trường'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000db', 1, '학교', null, 'school'),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000db', 2, '가다', null, 'to go'),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000dc', 1, '학교', null, 'escuela');

select t.as_user('00000000-0000-4000-8000-0000000000e1');

-- 1. STY-70, STY-71: the list is ordered, the first is the main one; invalid lists are refused.
insert into t.ids values ('story', t.save_story('{900,901}'));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));
do $$
begin
  assert (select array_agg(language_id order by "position") from public.story_translation_languages where story_id = t.id('story'))
    = array[900, 901]::smallint[], 'the languages are saved in order';
  assert public.fc_stories_get_story_editor(t.id('story')) -> 'story' -> 'translation_language_ids' = '[900, 901]'::jsonb,
    'the editor reads the ordered list';
end $$;
select t.expect_error($q$select t.save_story('{}')$q$, '23514');
select t.expect_error($q$select t.save_story('{5}')$q$, '23514');
select t.expect_error($q$select t.save_story('{900,900}')$q$, '22023');
select t.expect_error($q$select t.save_story('{900,NULL}')$q$, '22023');
select t.expect_error($q$select t.save_story('{900,901,902,903}')$q$, '23514');
select t.expect_error($q$select t.save_story('{999}')$q$, '23503');
-- Reordering keeps both rows (the positions swap without a unique clash).
select t.save_story('{901,900}');
select t.save_story('{900,901}');

-- 2. STY-77: a deck may go to any of the story's languages.
do $$
declare r jsonb;
begin
  r := public.fc_stories_get_story_editor(t.id('story'));
  assert (select array_agg((o ->> 'language_id')::int order by (o ->> 'language_id')::int) from jsonb_array_elements(r -> 'deck_options') o)
    = array[900, 901], 'the options are the decks of every story language';
  perform public.fc_stories_set_story_decks(t.id('story'), array['00000000-0000-4000-8000-0000000000da', '00000000-0000-4000-8000-0000000000db']::uuid[]);
  r := public.fc_stories_get_story_editor(t.id('story'));
  assert (select string_agg(d ->> 'language_id', ',') from jsonb_array_elements(r -> 'decks') d) = '900,901', 'the linked decks carry their language';
  assert (select bool_and((c ->> 'language_id') is not null) from jsonb_array_elements(public.fc_stories_find_deck_cards(t.id('story'), '학교')) c)
    and jsonb_array_length(public.fc_stories_find_deck_cards(t.id('story'), '학교')) = 2, 'the deck cards carry their language';
end $$;
select t.expect_error(format($q$select public.fc_stories_set_story_decks(%L, array['00000000-0000-4000-8000-0000000000dc']::uuid[])$q$, t.id('story')), '23514');

-- 3. STY-73: one translation per language; reading picks a language, falling back to the main one.
do $$
declare r jsonb;
begin
  r := t.save_block('{"900": "a", "901": "b"}');
  assert (r ->> 'translated')::int = 2, 'both translations are counted';
  r := public.fc_stories_get_chapter_editor(t.id('ch1'));
  assert r -> 'blocks' -> 0 -> 'translations' = '{"900": "a", "901": "b"}'::jsonb, 'the editor reads every translation';
  assert r -> 'translation_languages' = '[{"id": 900, "code": "xx-test", "name": "Lang 900"}, {"id": 901, "code": "xy-test", "name": "Lang 901"}]'::jsonb,
    'the editor reads the story languages in order';
end $$;
select public.fc_stories_set_chapter_status(t.id('ch1'), 'published');
select public.fc_stories_set_story_status(t.id('story'), 'published');
do $$
begin
  assert public.fc_stories_get_chapter(t.id('ch1'), 901::smallint) -> 'paragraphs' -> 0 ->> 'translation' = 'b', 'the chosen language is read';
  assert public.fc_stories_get_chapter(t.id('ch1')) -> 'paragraphs' -> 0 ->> 'translation' = 'a', 'no language reads the main one';
  assert public.fc_stories_get_chapter(t.id('ch1'), 902::smallint) -> 'paragraphs' -> 0 ->> 'translation' = 'a',
    'a language outside the story reads the main one';
  assert jsonb_array_length(public.fc_stories_get_chapter(t.id('ch1'), 901::smallint) -> 'paragraphs') = 1, 'one paragraph, not one per language';
  perform t.save_block('{"900": "a"}');
  assert (select deleted_at is not null from public.story_paragraph_translations where language_id = 901), 'a language left out is soft-deleted';
  assert (select deleted_at is null from public.story_paragraph_translations where language_id = 900), 'the other stays';
  perform t.save_block('{"900": "a", "901": "b"}');
  assert (select deleted_at is null from public.story_paragraph_translations where language_id = 901), 'translating again restores the row';
end $$;
select t.expect_error($q$select t.save_block('{"902": "c"}')$q$, '22023');
select t.expect_error($q$select t.save_block('["a"]')$q$, '22023');
select t.expect_error(format($q$select public.fc_stories_save_chapter_content(%L, '[{"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "학교에 가다", "translation": "x"}]')$q$,
  t.id('ch1')), '22023');

-- 3b. STY-76, STY-78, STY-79: marked words carry one meaning per language; deck matches merge every deck of the same front.
select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meanings": {"900": " cây ", "901": "tree"}},
  {"id": "00000000-0000-4000-8000-0000000000a2", "start": 3, "length": 2, "meanings": {"901": "sea"}}]');
do $$
begin
  assert (select meanings from public.story_glossary_terms where source = 'deck' and start_offset = 0 and deleted_at is null)
    = '{"900": "trường", "901": "school"}'::jsonb, 'one match takes the meaning of every language';
  assert (select card_id from public.story_glossary_terms where source = 'deck' and start_offset = 0 and deleted_at is null)
    = '00000000-0000-4000-8000-0000000000c1', 'the earliest linked deck gives the card';
  assert (select meanings from public.story_glossary_terms where source = 'deck' and start_offset = 4 and deleted_at is null)
    = '{"901": "to go"}'::jsonb, 'a front found in one deck has one meaning';
  assert (select meanings from public.story_glossary_terms where id = '00000000-0000-4000-8000-0000000000a1')
    = '{"900": "cây", "901": "tree"}'::jsonb, 'manual meanings are trimmed and kept per language';
  assert public.fc_stories_get_chapter_editor(t.id('ch1')) -> 'blocks' -> 1 -> 'terms' -> 0 -> 'meanings' = '{"900": "cây", "901": "tree"}'::jsonb,
    'the editor reads the manual meanings';
  assert public.fc_stories_get_chapter_editor(t.id('ch1')) -> 'blocks' -> 0 -> 'deck_terms' -> 0 -> 'meanings' = '{"900": "trường", "901": "school"}'::jsonb,
    'the editor reads the deck meanings';
  assert jsonb_array_length(public.fc_stories_get_chapter(t.id('ch1'), 900::smallint) -> 'paragraphs' -> 0 -> 'terms') = 1,
    'a word without a meaning in the reading language is not shown';
  assert jsonb_array_length(public.fc_stories_get_chapter(t.id('ch1'), 901::smallint) -> 'paragraphs' -> 0 -> 'terms') = 2, 'both words have 901';
  assert public.fc_stories_get_chapter(t.id('ch1'), 901::smallint) -> 'paragraphs' -> 0 -> 'terms' -> 0 ->> 'meaning' = 'school',
    'the meaning is read in the reading language';
  assert public.fc_stories_get_chapter(t.id('ch1')) -> 'paragraphs' -> 1 -> 'terms' -> 0 ->> 'meaning' = 'cây', 'no language reads the main one';
end $$;
select t.expect_error($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meanings": {}}]')$q$, '22023');
select t.expect_error($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meanings": {"900": "  "}}]')$q$, '22023');
select t.expect_error($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meanings": {"902": "x"}}]')$q$, '22023');
select t.expect_error($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meaning": "x"}]')$q$, '22023');
select t.expect_error(format($q$select t.save_terms('[{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meanings": {"900": "%s"}}]')$q$,
  repeat('x', 501)), '22023');

-- 4. STY-72: removing a language drops its translations and the decks into it; the change is audited.
select t.save_story('{900}');
do $$
begin
  assert (select count(*) from public.story_paragraph_translations where language_id = 901 and deleted_at is null) = 0, 'the removed language''s translations go';
  assert (select count(*) from public.story_paragraph_translations where language_id = 900 and deleted_at is null) = 1, 'the kept language''s stay';
  assert not exists (select 1 from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id
    where sd.story_id = t.id('story') and d.second_language_id = 901), 'decks into the removed language are unlinked';
  assert exists (select 1 from public.story_decks where story_id = t.id('story') and curated_deck_id = '00000000-0000-4000-8000-0000000000da'),
    'decks into a kept language stay linked';
  assert exists (select 1 from public.admin_audit_logs a where a.action = 'content.story_updated' and a.target_id = t.id('story')::text
    and a.before -> 'translation_language_ids' = '[900, 901]'::jsonb and a.after -> 'translation_language_ids' = '[900]'::jsonb),
    'the audit keeps the languages before and after';
  assert (select meanings from public.story_glossary_terms where source = 'deck' and start_offset = 0 and deleted_at is null) = '{"900": "trường"}'::jsonb,
    'a deck match keeps the meanings of the kept languages';
  assert not exists (select 1 from public.story_glossary_terms where source = 'deck' and start_offset = 4 and deleted_at is null),
    'a match whose only deck was unlinked goes';
  assert (select meanings from public.story_glossary_terms where id = '00000000-0000-4000-8000-0000000000a1') = '{"900": "cây"}'::jsonb,
    'a manual word loses the removed meaning';
  assert (select needs_review and meanings = '{}'::jsonb from public.story_glossary_terms where id = '00000000-0000-4000-8000-0000000000a2'),
    'a manual word left without a meaning waits for review';
end $$;
select t.expect_error($q$select t.save_story('{}')$q$, '23514');

do $$
begin
  assert not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'stories' and column_name = 'translation_language_id'),
    'the single translation language column is gone (WBS 25.8)';
  assert not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'story_glossary_terms' and column_name = 'meaning'),
    'the single meaning column is gone (WBS 25.8)';
end $$;

rollback;
select 'story-languages: ok' as result;
