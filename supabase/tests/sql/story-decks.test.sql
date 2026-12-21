-- Story decks and automatic marked words, server side (WBS 21.9; docs/product/features/stories.md STY-55..STY-57, STY-60, AC-ST09).
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 learner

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

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind)
values (900, 'xx-test', null, null, 'Test language', 'Test language', null, 9, 0, 'ltr', 'language');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into public.content_sources (id, name, url, license) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'https://example.test/team', 'self_authored');
-- Korean (5) to the test language: two published decks (the first wins a shared front), one draft and one of another pair.
insert into public.curated_decks (id, first_language_id, second_language_id, first_name, source_id, status, published_at) values
  ('00000000-0000-4000-8000-0000000000d1', 5, 900, 'Food', '00000000-0000-4000-8000-0000000000b1', 'published', now()),
  ('00000000-0000-4000-8000-0000000000d2', 5, 900, 'School', '00000000-0000-4000-8000-0000000000b1', 'published', now()),
  ('00000000-0000-4000-8000-0000000000d3', 5, 900, 'Draft', '00000000-0000-4000-8000-0000000000b1', 'draft', null),
  ('00000000-0000-4000-8000-0000000000d4', 900, 5, 'Reverse', '00000000-0000-4000-8000-0000000000b1', 'published', now());
insert into public.curated_cards (id, deck_id, "position", first_text, first_transcription, second_text) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000d1', 1, '사과', 'sagwa', 'apple'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000d1', 2, '학교', null, 'school (food deck)'),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000d2', 1, '학교', null, 'school'),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000d2', 2, '가다', null, 'to go'),
  ('00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-0000000000d2', 3, '좋은 아침', null, 'good morning');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('plain', public.fc_stories_save_story(null, 'Plain', '', null, 5::smallint, null, null, false, false, null));
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Learn', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, array[900]::smallint[], null, true, false, null));
insert into t.ids values ('ch', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'story'), 'One'));
-- "사과를" carries a particle; "(학교에" punctuation and a particle; "좋은" is half of a two-word front; "사과" is marked by hand.
select public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch'), '[
  {"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "나는 사과를 먹고 (학교에 갔다. 좋은 아침!"},
  {"id": "00000000-0000-4000-8000-000000000b02", "kind": "text", "text": "사과 하나.",
   "terms": [{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meanings": {"900": "quả táo"}}]}
]');

-- 1. Linking validates the story and the decks (STY-55).
select t.expect_error(format($q$select public.fc_stories_set_story_decks(%L, array['00000000-0000-4000-8000-0000000000d1']::uuid[])$q$,
  (select id from t.ids where name = 'plain')), '23514');
select t.expect_error(format($q$select public.fc_stories_set_story_decks(%L, array['00000000-0000-4000-8000-0000000000d3']::uuid[])$q$,
  (select id from t.ids where name = 'story')), '23514');
select t.expect_error(format($q$select public.fc_stories_set_story_decks(%L, array['00000000-0000-4000-8000-0000000000d4']::uuid[])$q$,
  (select id from t.ids where name = 'story')), '23514');
select t.expect_error(format($q$select public.fc_stories_set_story_decks(%L, array['00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000d1']::uuid[])$q$,
  (select id from t.ids where name = 'story')), '22023');
do $$
declare r jsonb;
begin
  r := public.fc_stories_get_story_editor((select id from t.ids where name = 'story'));
  assert jsonb_array_length(r -> 'decks') = 0, 'no deck is linked yet';
  assert (select string_agg(d ->> 'name', ',' order by d ->> 'name') from jsonb_array_elements(r -> 'deck_options') d) = 'Food,School',
    'the options are the published decks of the story''s language pair';
  r := public.fc_stories_set_story_decks((select id from t.ids where name = 'story'),
    array['00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000d2']::uuid[]);
  assert (r ->> 'decks')::int = 2 and (r ->> 'terms')::int = 2, 'linking returns the decks and the deck matches';
  r := public.fc_stories_get_story_editor((select id from t.ids where name = 'story'));
  assert (select string_agg(d ->> 'name', ',') from jsonb_array_elements(r -> 'decks') d) = 'Food,School', 'the linked decks keep their order';
end $$;

-- 2. The matches (STY-56, STY-57): particle stripped, punctuation trimmed, only the stem marked; manual wins; two-word fronts skipped.
do $$
declare r jsonb;
begin
  r := public.fc_stories_get_chapter_editor((select id from t.ids where name = 'ch'));
  assert (select string_agg(format('%s+%s=%s', g ->> 'start', g ->> 'length', g -> 'meanings' ->> '900'), ',') from jsonb_array_elements(r -> 'blocks' -> 0 -> 'deck_terms') g)
    = '3+2=apple,11+2=school (food deck)', 'stems are marked with the earliest deck''s card';
  assert r -> 'blocks' -> 0 -> 'deck_terms' -> 0 ->> 'transcription' = 'sagwa', 'the card''s transcription is copied';
  assert jsonb_array_length(r -> 'blocks' -> 1 -> 'deck_terms') = 0, 'a manual term wins over a deck match on the same range';
  assert jsonb_array_length(r -> 'blocks' -> 1 -> 'terms') = 1, 'the manual term is still there';
  -- Reordering the decks: the shared front now comes from the other deck.
  perform public.fc_stories_set_story_decks((select id from t.ids where name = 'story'),
    array['00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000d1']::uuid[]);
  r := public.fc_stories_get_chapter_editor((select id from t.ids where name = 'ch'));
  assert r -> 'blocks' -> 0 -> 'deck_terms' -> 1 -> 'meanings' ->> '900' = 'school', 'the earlier linked deck wins a shared front';
  insert into t.ids values ('apple', (r -> 'blocks' -> 0 -> 'deck_terms' -> 0 ->> 'id')::uuid);
end $$;

-- 3. Turning a wrong match off keeps it off through later matches (AC-ST09).
select t.expect_error($q$select public.fc_stories_set_term_disabled('00000000-0000-4000-8000-0000000000a1', true)$q$, '22023');
do $$
declare r jsonb;
begin
  assert public.fc_stories_set_term_disabled((select id from t.ids where name = 'apple'), true), 'turning off returns true';
  assert not public.fc_stories_set_term_disabled((select id from t.ids where name = 'apple'), true), 'again returns false';
  perform public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch'), '[
    {"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "나는 사과를 먹고 (학교에 갔다. 좋은 아침!"},
    {"id": "00000000-0000-4000-8000-000000000b02", "kind": "text", "text": "사과 하나.",
     "terms": [{"id": "00000000-0000-4000-8000-0000000000a1", "start": 0, "length": 2, "meanings": {"900": "quả táo"}}]}
  ]');
  r := public.fc_stories_get_chapter_editor((select id from t.ids where name = 'ch'));
  assert r -> 'blocks' -> 0 -> 'deck_terms' -> 0 ->> 'id' = (select id::text from t.ids where name = 'apple')
    and (r -> 'blocks' -> 0 -> 'deck_terms' -> 0 ->> 'is_disabled')::boolean, 'the same match keeps its row and stays off';
  -- Editing the text moves the match: the old row goes, a new one is marked.
  perform public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch'), '[
    {"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "우리는 학교를 가다"}
  ]');
  r := public.fc_stories_get_chapter_editor((select id from t.ids where name = 'ch'));
  assert (select string_agg(format('%s+%s', g ->> 'start', g ->> 'length'), ',') from jsonb_array_elements(r -> 'blocks' -> 0 -> 'deck_terms') g) = '4+2,8+2',
    'the matches follow the new text';
end $$;

-- 4. An editor takes a meaning from a card of the linked decks (STY-60).
do $$
declare r jsonb;
begin
  r := public.fc_stories_find_deck_cards((select id from t.ids where name = 'story'), '학교에');
  assert (select string_agg(c ->> 'meaning', ',') from jsonb_array_elements(r) c) = 'school,school (food deck)', 'cards whose front starts the word, in deck order';
  assert jsonb_array_length(public.fc_stories_find_deck_cards((select id from t.ids where name = 'story'), '  ')) = 0, 'a blank word finds nothing';
end $$;

-- 5. Learners read the matches of a published chapter, without the turned-off ones; unlinking removes the matches.
select public.fc_stories_save_chapter_content((select id from t.ids where name = 'ch'), '[
  {"id": "00000000-0000-4000-8000-000000000b01", "kind": "text", "text": "나는 사과를 먹고 학교에 가다"}
]');
select public.fc_stories_set_chapter_status((select id from t.ids where name = 'ch'), 'published');
select public.fc_stories_set_story_status((select id from t.ids where name = 'story'), 'published');
select public.fc_stories_set_term_disabled((select g.id from public.fc_stories_get_chapter_editor((select id from t.ids where name = 'ch')) r,
  jsonb_array_elements(r -> 'blocks' -> 0 -> 'deck_terms') d, lateral (select (d ->> 'id')::uuid as id) g limit 1), true);
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error(format($q$select public.fc_stories_set_story_decks(%L, '{}')$q$, (select id from t.ids where name = 'story')), '42501');
select t.expect_error('select * from public.story_decks', '42501');
do $$
declare r jsonb := public.fc_stories_get_chapter((select id from t.ids where name = 'ch'));
begin
  assert (select count(*) from public.story_glossary_terms) = 2, 'learners see the live matches, not the turned-off one';
  assert (select string_agg(g ->> 'meaning', ',') from jsonb_array_elements(r -> 'paragraphs' -> 0 -> 'terms') g) = 'school,to go',
    'the reading RPC returns the deck matches with their meanings';
  assert r -> 'paragraphs' -> 0 -> 'terms' -> 0 ->> 'source' = 'deck', 'with their source';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  assert (public.fc_stories_set_story_decks((select id from t.ids where name = 'story'), '{}') ->> 'terms')::int = 0, 'unlinking every deck removes the matches';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.admin_audit_logs where action in ('content.story_decks_changed', 'content.story_term_disabled_changed')) >= 4,
    'links and turned-off matches are audited (STY-07)';
end $$;

rollback;
select 'story-decks: ok' as result;
