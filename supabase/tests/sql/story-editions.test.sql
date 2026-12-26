-- Chapter editions, the read model of stories (docs/product/features/stories-editions.md ED1..ED10, AC-ED01..AC-ED03): one row per
-- (visible chapter, visible language), exact after every write, written only when its document changes.
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 learner

begin;

create schema t;
grant usage on schema t to public;
create table t.ids (name text primary key, id uuid);
grant select on t.ids to public;
create table t.seen (key text primary key, place tid);
create function t.id(p_name text) returns uuid language sql stable as $$ select id from t.ids where name = p_name $$;
grant execute on function t.id(text) to public;
create function t.block(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-000000000b' || lpad(n::text, 2, '0'))::uuid $$;
grant execute on function t.block(integer) to public;
create function t.as_user(uid text) returns void language sql as $$ select set_config('request.jwt.claim.sub', uid, true) $$;
grant execute on function t.as_user(text) to public;
create function t.expect(p_what text, p_ok boolean) returns void language plpgsql as $$
begin
  if p_ok is not true then
    raise exception 'not true: %', p_what;
  end if;
end;
$$;
grant execute on function t.expect(text, boolean) to public;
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
-- The editions of the test story as "chapter:language", by the names of t.ids.
create function t.editions() returns text[] language sql stable as $$
  select coalesce(array_agg(i.name || ':' || e.language_id order by i.name, e.language_id), '{}')
  from public.story_chapter_editions e join t.ids i on i.id = e.chapter_id where e.story_id = t.id('story')
$$;
create function t.doc(p_chapter text, p_language integer) returns jsonb language sql stable as $$
  select e.document from public.story_chapter_editions e where e.chapter_id = t.id(p_chapter) and e.language_id = p_language
$$;
-- After every write the read model is exact (AC-ED01) and holds exactly the expected editions.
create function t.expect_editions(p_what text, p_expected text[]) returns void language plpgsql as $$
declare v_problems text;
begin
  select string_agg(v.chapter_id || ':' || v.language_id || ' ' || v.problem, ', ') into v_problems from private.fc_stories_validate_chapter_editions() v;
  if v_problems is not null then
    raise exception '%: the read model differs from the authoring tables: %', p_what, v_problems;
  end if;
  if t.editions() is distinct from p_expected then
    raise exception '%: expected the editions %, got %', p_what, p_expected, t.editions();
  end if;
  if exists (select 1 from public.story_chapter_editions e where e.content_hash is distinct from md5(e.document::text)) then
    raise exception '%: an edition has a hash that is not the hash of its document', p_what;
  end if;
end;
$$;
-- Runs a statement and checks that exactly the expected editions were written or removed (a written row moves to another ctid).
create function t.expect_written(p_what text, p_stmt text, p_expected text[]) returns void language plpgsql as $$
declare v_written text[];
begin
  delete from t.seen;
  insert into t.seen select i.name || ':' || e.language_id, e.ctid from public.story_chapter_editions e join t.ids i on i.id = e.chapter_id;
  execute p_stmt;
  v_written := array(
    select coalesce(n.key, s.key) from t.seen s
      full join (select i.name || ':' || e.language_id as key, e.ctid as place from public.story_chapter_editions e join t.ids i on i.id = e.chapter_id) n
        on n.key = s.key
    where s.place is distinct from n.place order by 1);
  if v_written is distinct from array(select e from unnest(p_expected) e order by 1) then
    raise exception '%: expected % to be written, got %', p_what, p_expected, v_written;
  end if;
end;
$$;
create function t.blocks(p_sun text default 'The sun rose.', p_sun_900 text default 'S900', p_plain text default 'No translation.',
  p_dawn_900 text default 'D900', p_with_quote boolean default true) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', t.block(1), 'kind', 'heading', 'text', 'Dawn', 'translations', jsonb_build_object('900', p_dawn_900)),
    jsonb_build_object('id', t.block(2), 'kind', 'text', 'text', p_sun, 'marks', '[{"type": "bold", "start": 0, "length": 3}]'::jsonb,
      'translations', jsonb_build_object('900', p_sun_900, '901', 'S901'),
      'terms', jsonb_build_array(jsonb_build_object('id', t.block(21), 'start', 4, 'length', 3, 'meanings', jsonb_build_object('900', 'sun')))),
    jsonb_build_object('id', t.block(3), 'kind', 'text', 'text', p_plain, 'marks', '[{"type": "italic", "start": 0, "length": 2}]'::jsonb),
    jsonb_build_object('id', t.block(4), 'kind', 'image', 'asset_id', '00000000-0000-4000-8000-0000000000f1', 'caption', 'Sea'),
    jsonb_build_object('id', t.block(5), 'kind', 'divider'))
    || case when p_with_quote then jsonb_build_array(
      jsonb_build_object('id', t.block(6), 'kind', 'quote', 'text', 'Old words.', 'translations', jsonb_build_object('901', 'Q901')))
    else '[]'::jsonb end
$$;
create function t.save_story(p_text integer, p_languages integer[]) returns uuid language sql as $$
  select public.fc_stories_save_story(t.id('story'), 'Editions', '', '00000000-0000-4000-8000-0000000000f1', p_text::smallint,
    p_languages::smallint[], null, false, false, null)
$$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind) values
  (900, 'xx-test-a', null, null, 'Lang 900', 'Lang 900', null, 9, 0, 'ltr', 'language'),
  (901, 'xx-test-b', null, null, 'Lang 901', 'Lang 901', null, 9, 0, 'ltr', 'language'),
  (902, 'xx-test-c', null, null, 'Lang 902', 'Lang 902', null, 9, 0, 'ltr', 'language');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
select t.as_user('00000000-0000-4000-8000-0000000000e1');

-- The authoring side: a language added today is shown to readers at once; titles per language start empty.
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Editions', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint,
  '{900,901}'::smallint[], null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));
insert into t.ids values ('ch2', public.fc_stories_save_chapter(null, t.id('story'), 'Two'));
select t.expect('new languages are published', (select count(*) = 2 and bool_and(l.status = 'published' and l.title is null and l.description is null)
  from public.story_translation_languages l where l.story_id = t.id('story')));
select t.expect('a language without a status is a draft', (select column_default like '%draft%' from information_schema.columns
  where table_schema = 'public' and table_name = 'story_translation_languages' and column_name = 'status'));
select t.expect('chapter titles per language start empty', (select title_translations = '{}'::jsonb from public.story_chapters where id = t.id('ch1')));
select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks());
select public.fc_stories_save_chapter_content(t.id('ch2'), jsonb_build_array(jsonb_build_object('id', t.block(7), 'kind', 'text', 'text', 'Next.')));
select t.expect('a marked word sits on the text language', (select language_id = 5 from public.story_glossary_terms where id = t.block(21)));

-- AC-ED03: a draft chapter of a draft story has no edition.
select t.expect_editions('drafts', '{}');

-- The document (section 5.2): the original carries text and marks; a translation carries the translation and n, or the original and src.
select t.expect('the original document', private.fc_stories_get_chapter_edition_document(t.id('ch1'), 5::smallint) = jsonb_build_object(
  'v', 1, 'translated', 4, 'total', 4, 'blocks', jsonb_build_array(
    jsonb_build_object('id', t.block(1), 'pos', 1, 'kind', 'heading', 'text', 'Dawn'),
    jsonb_build_object('id', t.block(2), 'pos', 2, 'kind', 'text', 'text', 'The sun rose.', 'marks', '[{"type": "bold", "start": 0, "length": 3}]'::jsonb),
    jsonb_build_object('id', t.block(3), 'pos', 3, 'kind', 'text', 'text', 'No translation.', 'marks', '[{"type": "italic", "start": 0, "length": 2}]'::jsonb),
    jsonb_build_object('id', t.block(4), 'pos', 4, 'kind', 'image', 'asset_id', '00000000-0000-4000-8000-0000000000f1', 'caption', 'Sea'),
    jsonb_build_object('id', t.block(5), 'pos', 5, 'kind', 'divider'),
    jsonb_build_object('id', t.block(6), 'pos', 6, 'kind', 'quote', 'text', 'Old words.'))));
select t.expect('the document of a translation', private.fc_stories_get_chapter_edition_document(t.id('ch1'), 900::smallint) = jsonb_build_object(
  'v', 1, 'translated', 2, 'total', 4, 'blocks', jsonb_build_array(
    jsonb_build_object('id', t.block(1), 'pos', 1, 'kind', 'heading', 'text', 'D900', 'n', 4),
    jsonb_build_object('id', t.block(2), 'pos', 2, 'kind', 'text', 'text', 'S900', 'n', 13),
    jsonb_build_object('id', t.block(3), 'pos', 3, 'kind', 'text', 'text', 'No translation.', 'marks', '[{"type": "italic", "start": 0, "length": 2}]'::jsonb, 'src', true),
    jsonb_build_object('id', t.block(4), 'pos', 4, 'kind', 'image', 'asset_id', '00000000-0000-4000-8000-0000000000f1', 'caption', 'Sea'),
    jsonb_build_object('id', t.block(5), 'pos', 5, 'kind', 'divider'),
    jsonb_build_object('id', t.block(6), 'pos', 6, 'kind', 'quote', 'text', 'Old words.', 'src', true))));

-- Publishing: a chapter gets its editions when readers see it, which needs the story published too.
select public.fc_stories_set_chapter_status(t.id('ch1'), 'published');
select t.expect_editions('a published chapter of a draft story', '{}');
select public.fc_stories_set_story_status(t.id('story'), 'published');
select t.expect_editions('published', '{ch1:5,ch1:900,ch1:901}');
select t.expect('the stored document is the built one', t.doc('ch1', 900) = private.fc_stories_get_chapter_edition_document(t.id('ch1'), 900::smallint));
select t.expect('an edition carries its story', (select bool_and(e.story_id = t.id('story')) from public.story_chapter_editions e));

-- AC-ED02: a save writes only the editions whose document changed.
select t.expect_written('same content', $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks())$$, '{}');
select t.expect_written('one translation', $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks(p_sun_900 => 'S900 again'))$$, '{ch1:900}');
select t.expect_written('an original text that is translated: the others get its new length',
  $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks('The sun set.', 'S900 again'))$$, '{ch1:5,ch1:900,ch1:901}');
select t.expect_written('an original text of the same length changes only the original',
  $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks('The sun sat.', 'S900 again'))$$, '{ch1:5}');
select t.expect_written('an original text that is not translated',
  $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks('The sun sat.', 'S900 again', 'Still none.'))$$, '{ch1:5,ch1:900,ch1:901}');
select t.expect_written('a translation cleared', $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks('The sun sat.', 'S900 again', 'Still none.', ''))$$, '{ch1:900}');
select t.expect('a cleared translation shows the original', t.doc('ch1', 900) -> 'blocks' -> 0 = jsonb_build_object('id', t.block(1), 'pos', 1, 'kind', 'heading', 'text', 'Dawn', 'src', true)
  and (t.doc('ch1', 900) ->> 'translated')::integer = 1);
select t.expect_written('a block removed', $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks('The sun sat.', 'S900 again', 'Still none.', '', false))$$, '{ch1:5,ch1:900,ch1:901}');
select t.expect('a removed block and its translation leave every edition', (select bool_and(jsonb_array_length(e.document -> 'blocks') = 5) from public.story_chapter_editions e)
  and (t.doc('ch1', 901) ->> 'translated')::integer = 1 and (t.doc('ch1', 901) ->> 'total')::integer = 3);
select t.expect_editions('after the saves', '{ch1:5,ch1:900,ch1:901}');

-- The story's languages: a reorder writes nothing, a removed language takes its editions, a language added back starts untranslated.
select t.expect_written('languages reordered', $$select t.save_story(5, '{901,900}')$$, '{}');
select t.expect_written('language removed', $$select t.save_story(5, '{900}')$$, '{ch1:901}');
select t.expect_editions('language removed', '{ch1:5,ch1:900}');
select t.expect_written('language added back', $$select t.save_story(5, '{900,901}')$$, '{ch1:901}');
select t.expect('a language without translations shows the original everywhere', (t.doc('ch1', 901) ->> 'translated')::integer = 0
  and (select bool_and(b ->> 'kind' in ('image', 'divider') or (b -> 'src') = 'true'::jsonb) from jsonb_array_elements(t.doc('ch1', 901) -> 'blocks') b));
select t.expect_editions('language added back', '{ch1:5,ch1:900,ch1:901}');
select t.expect_written('text language changed', $$select t.save_story(902, '{900,901}')$$, '{ch1:5,ch1:902}');
select t.expect_editions('text language changed', '{ch1:900,ch1:901,ch1:902}');
select t.expect('the marked words follow the text language', (select language_id = 902 from public.story_glossary_terms where id = t.block(21)));
select t.expect_written('text language back', $$select t.save_story(5, '{900,901}')$$, '{ch1:5,ch1:902}');

-- AC-ED03: every way a chapter appears to readers or leaves them.
select t.expect_written('the other chapters published', $$select public.fc_stories_publish_draft_chapters(t.id('story'))$$, '{ch2:5,ch2:900,ch2:901}');
select t.expect_editions('two chapters', '{ch1:5,ch1:900,ch1:901,ch2:5,ch2:900,ch2:901}');
select public.fc_stories_set_chapter_status(t.id('ch1'), 'hidden');
select t.expect_editions('chapter hidden', '{ch2:5,ch2:900,ch2:901}');
select public.fc_stories_set_chapter_status(t.id('ch1'), 'published');
select t.expect_editions('chapter shown again', '{ch1:5,ch1:900,ch1:901,ch2:5,ch2:900,ch2:901}');
select public.fc_stories_set_story_status(t.id('story'), 'hidden');
select t.expect_editions('story hidden', '{}');
select public.fc_stories_set_story_status(t.id('story'), 'published');
select t.expect_editions('story shown again', '{ch1:5,ch1:900,ch1:901,ch2:5,ch2:900,ch2:901}');
select public.fc_stories_delete_chapter(t.id('ch2'));
select t.expect_editions('chapter deleted', '{ch1:5,ch1:900,ch1:901}');

-- A visible chapter without a block still has its editions, empty (a chapter inserted as published by a data load).
insert into t.ids values ('ch3', gen_random_uuid());
insert into public.story_chapters (id, story_id, "position", title, status, first_published_at) values (t.id('ch3'), t.id('story'), 3, 'Three', 'published', now());
select t.expect_editions('an empty visible chapter', '{ch1:5,ch1:900,ch1:901,ch3:5,ch3:900,ch3:901}');
select t.expect('an empty chapter has an empty document', t.doc('ch3', 900) = '{"v": 1, "translated": 0, "total": 0, "blocks": []}'::jsonb);
delete from public.story_chapters where id = t.id('ch3');
select t.expect_editions('a chapter removed from the table', '{ch1:5,ch1:900,ch1:901}');

-- ED7: a draft language has no edition. Its editor control comes later, so the status is set here and the story rebuilt.
-- The validation names what a write that skipped the rebuild leaves behind: extra, stale, missing.
update public.story_translation_languages set status = 'draft' where story_id = t.id('story') and language_id = 901;
select t.expect('an edition of a draft language is extra', (select array_agg(v.language_id || ' ' || v.problem) = '{901 extra}' from private.fc_stories_validate_chapter_editions(t.id('story')) v));
select t.expect('a story rebuild removes it', private.fc_stories_rebuild_story_editions(t.id('story')) = 1);
select t.expect_editions('language in draft', '{ch1:5,ch1:900}');
update public.story_paragraphs set body = jsonb_set(body, '{text}', '"Written past the routine."') where id = t.block(3);
delete from public.story_chapter_editions where chapter_id = t.id('ch1') and language_id = 900;
select t.expect('a skipped rebuild is found', (select array_agg(v.language_id || ' ' || v.problem order by v.language_id) = '{5 stale,900 missing}'
  from private.fc_stories_validate_chapter_editions() v));
select t.expect('another story is not this story''s problem', not exists (select 1 from private.fc_stories_validate_chapter_editions(gen_random_uuid())));
select t.expect('a chapter rebuild repairs it', private.fc_stories_rebuild_chapter_editions(t.id('ch1')) = 2);
update public.story_translation_languages set status = 'published' where story_id = t.id('story') and language_id = 901;
select private.fc_stories_rebuild_story_editions(t.id('story'));
select t.expect_editions('repaired', '{ch1:5,ch1:900,ch1:901}');

-- Readers: the table is read-only and shows visible chapters; the RPC gives one edition in the shape of the synced row (STY-103).
insert into t.ids values ('ch4', public.fc_stories_save_chapter(null, t.id('story'), 'Four'));
select public.fc_stories_save_chapter_content(t.id('ch4'), jsonb_build_array(jsonb_build_object('id', t.block(8), 'kind', 'text', 'text', 'Draft.')));
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect('a reader sees the editions', (select count(*) = 3 from public.story_chapter_editions));
select t.expect('the asked language', (select e ->> 'language_id' = '900' and e ->> 'chapter_id' = t.id('ch1')::text and e ->> 'story_id' = t.id('story')::text
    and e -> 'document' = (select d.document from public.story_chapter_editions d where d.chapter_id = t.id('ch1') and d.language_id = 900)
    and e ? 'updated_at'
  from public.fc_stories_get_chapter_edition(t.id('ch1'), 900::smallint) e));
select t.expect('a language the story does not have gives the original', public.fc_stories_get_chapter_edition(t.id('ch1'), 902::smallint) ->> 'language_id' = '5');
select t.expect('no language gives the original', public.fc_stories_get_chapter_edition(t.id('ch1'), null) ->> 'language_id' = '5');
select t.expect_error($$select public.fc_stories_get_chapter_edition(t.id('ch4'), 5::smallint)$$, '22023');
select t.expect_error($$select public.fc_stories_get_chapter_edition(gen_random_uuid(), 5::smallint)$$, '22023');
select t.expect_error($$update public.story_chapter_editions set content_hash = 'x'$$, '42501');
select t.expect_error($$delete from public.story_chapter_editions$$, '42501');
select t.expect_error($$insert into public.story_chapter_editions (chapter_id, language_id, story_id, document, content_hash)
  values (t.id('ch4'), 5, t.id('story'), '{"blocks": []}', 'x')$$, '42501');
select t.expect_error($$select private.fc_stories_rebuild_chapter_editions(t.id('ch1'))$$, '42501');
select t.as_user('');
select t.expect_error($$select public.fc_stories_get_chapter_edition(t.id('ch1'), 5::smallint)$$, '42501');
reset role;

-- The second lock: were a row left behind for a hidden chapter, the policy still keeps it from readers.
alter table public.story_chapters disable trigger trg_story_chapters__after_update_editions;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_chapter_status(t.id('ch1'), 'hidden');
select t.expect('the rows were left behind on purpose', (select count(*) = 3 from public.story_chapter_editions));
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect('a reader does not see them', (select count(*) = 0 from public.story_chapter_editions));
select t.expect_error($$select public.fc_stories_get_chapter_edition(t.id('ch1'), 5::smallint)$$, '22023');
reset role;
alter table public.story_chapters enable trigger trg_story_chapters__after_update_editions;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_chapter_status(t.id('ch1'), 'published');
select t.expect_editions('shown again after the lock test', '{ch1:5,ch1:900,ch1:901}');

-- A deleted story leaves nothing.
select public.fc_stories_delete_story(t.id('story'));
select t.expect_editions('story deleted', '{}');

rollback;
select 'story-editions: ok' as result;
