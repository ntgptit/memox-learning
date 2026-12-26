-- Chapter editions, the read model of stories (docs/product/features/stories-editions.md ED1..ED10, ED14, ED15, AC-ED01..AC-ED03,
-- AC-ED13): one index row per (visible chapter, visible language) carrying the hash of its document, exact after every write,
-- written only when the document changes; the document itself is published to object storage and recorded by compare-and-set.
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 learner

begin;

create schema t;
grant usage on schema t to public;
create table t.ids (name text primary key, id uuid);
grant select on t.ids to public;
create table t.seen (key text primary key, place tid);
create table t.notes (name text primary key, value text);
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
-- The document the authoring tables give now; the index row carries only its hash and size.
create function t.doc(p_chapter text, p_language integer) returns jsonb language sql stable as $$
  select private.fc_stories_get_chapter_edition_document(t.id(p_chapter), p_language::smallint)
$$;
create function t.hash(p_body text) returns text language sql immutable as $$ select encode(sha256(convert_to(p_body, 'UTF8')), 'hex') $$;
create function t.edition(p_chapter text, p_language integer) returns public.story_chapter_editions language sql stable as $$
  select e from public.story_chapter_editions e where e.chapter_id = t.id(p_chapter) and e.language_id = p_language
$$;
grant execute on function t.edition(text, integer) to public;
-- The editions whose document readers do not have yet, as "chapter:language".
create function t.pending() returns text[] language sql stable as $$
  select coalesce(array_agg(i.name || ':' || e.language_id order by i.name, e.language_id), '{}')
  from public.story_chapter_editions e join t.ids i on i.id = e.chapter_id where e.published_hash is distinct from e.content_hash
$$;
-- What the publisher does once the document is in object storage: record the hash it uploaded.
create function t.publish_one(p_chapter text, p_language integer) returns boolean language sql as $$
  select public.fc_stories_mark_chapter_edition_published(t.id(p_chapter), p_language::smallint, (t.edition(p_chapter, p_language)).content_hash)
$$;
create function t.publish() returns integer language sql as $$
  select count(*)::integer from public.fc_stories_list_unpublished_chapter_editions(50) q
  where public.fc_stories_mark_chapter_edition_published(q.chapter_id, q.language_id, q.content_hash)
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
  if exists (select 1 from public.story_chapter_editions e
      cross join lateral (select private.fc_stories_get_chapter_edition_document(e.chapter_id, e.language_id)::text as body) d
      where e.content_hash is distinct from t.hash(d.body) or e.byte_size is distinct from octet_length(d.body)) then
    raise exception '%: an edition has a hash or a size that is not its document''s', p_what;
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
select public.fc_stories_save_chapter_content(t.id('ch2'), jsonb_build_array(jsonb_build_object('id', t.block(7), 'kind', 'text', 'text', 'Tiếp theo, 다음.')));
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
select t.expect('an edition carries its story', (select bool_and(e.story_id = t.id('story')) from public.story_chapter_editions e));
select t.expect('the hash is the SHA-256 of the document as text, the size its bytes', (t.edition('ch1', 900)).content_hash = t.hash(t.doc('ch1', 900)::text)
  and (t.edition('ch1', 900)).content_hash ~ '^[0-9a-f]{64}$' and (t.edition('ch1', 900)).byte_size = octet_length(t.doc('ch1', 900)::text));

-- ED15: a new edition waits to be published. The queue hands the publisher the document as text with the hash of that very text;
-- recording is compare-and-set on the hash, so the index never names a document the publisher did not upload.
select t.expect('new editions wait', t.pending() = '{ch1:5,ch1:900,ch1:901}'
  and (select bool_and(e.published_hash is null and e.published_byte_size is null and e.published_at is null) from public.story_chapter_editions e));
select t.expect('the queue gives each document with its hash and size', (
  select count(*) = 3 and bool_and(q.body = private.fc_stories_get_chapter_edition_document(q.chapter_id, q.language_id)::text
    and q.content_hash = t.hash(q.body) and q.byte_size = octet_length(q.body) and q.content_hash = e.content_hash and q.byte_size = e.byte_size)
  from public.fc_stories_list_unpublished_chapter_editions(10) q
    join public.story_chapter_editions e on e.chapter_id = q.chapter_id and e.language_id = q.language_id));
select t.expect('the queue is cut at the limit', (select count(*) = 2 from public.fc_stories_list_unpublished_chapter_editions(2)));
select t.expect_error($$select * from public.fc_stories_list_unpublished_chapter_editions(0)$$, '22023');
select t.expect_error($$select * from public.fc_stories_list_unpublished_chapter_editions(51)$$, '22023');
select t.expect_error($$select * from public.fc_stories_list_unpublished_chapter_editions(null)$$, '22023');
select t.expect('a hash that is not the edition''s is not recorded', public.fc_stories_mark_chapter_edition_published(t.id('ch1'), 900::smallint, repeat('0', 64)) is false
  and public.fc_stories_mark_chapter_edition_published(gen_random_uuid(), 900::smallint, (t.edition('ch1', 900)).content_hash) is false
  and t.pending() = '{ch1:5,ch1:900,ch1:901}');
select t.expect('the uploaded hash is recorded', t.publish_one('ch1', 900) is true);
select t.expect('a published edition', (select e.published_hash = e.content_hash and e.published_byte_size = e.byte_size and e.published_at is not null
  from public.story_chapter_editions e where e.chapter_id = t.id('ch1') and e.language_id = 900) and t.pending() = '{ch1:5,ch1:901}');
select t.expect_written('recording it again writes nothing', $$select t.publish_one('ch1', 900)$$, '{}');
select t.expect('the rest is published', t.publish() = 2);
select t.expect('nothing waits', t.pending() = '{}' and not exists (select 1 from public.fc_stories_list_unpublished_chapter_editions(10)));

-- AC-ED02: a save writes only the editions whose document changed.
select t.expect_written('same content', $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks())$$, '{}');
insert into t.notes values ('published 900', (t.edition('ch1', 900)).published_hash);
select t.expect_written('one translation', $$select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks(p_sun_900 => 'S900 again'))$$, '{ch1:900}');
-- AC-ED13: the changed edition waits again; readers keep the document they have until the new one is recorded.
select t.expect('a changed edition waits and keeps what readers have', t.pending() = '{ch1:900}'
  and (t.edition('ch1', 900)).published_hash = (select value from t.notes where name = 'published 900')
  and (t.edition('ch1', 900)).content_hash <> (t.edition('ch1', 900)).published_hash);
select t.expect('an upload of the document before the change is not recorded',
  public.fc_stories_mark_chapter_edition_published(t.id('ch1'), 900::smallint, (select value from t.notes where name = 'published 900')) is false
  and t.pending() = '{ch1:900}');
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
select t.expect('a removed block and its translation leave every edition',
  (select bool_and(jsonb_array_length(private.fc_stories_get_chapter_edition_document(e.chapter_id, e.language_id) -> 'blocks') = 5) from public.story_chapter_editions e)
  and (t.doc('ch1', 901) ->> 'translated')::integer = 1 and (t.doc('ch1', 901) ->> 'total')::integer = 3);
select t.expect_editions('after the saves', '{ch1:5,ch1:900,ch1:901}');
select t.expect('every saved edition waits', t.pending() = '{ch1:5,ch1:900,ch1:901}');
select t.expect('and is published', t.publish() = 3);
select t.expect('nothing waits after the saves', t.pending() = '{}');

-- The story's languages: a reorder writes nothing, a removed language takes its editions, a language added back starts untranslated.
select t.expect_written('languages reordered', $$select t.save_story(5, '{901,900}')$$, '{}');
select t.expect_written('language removed', $$select t.save_story(5, '{900}')$$, '{ch1:901}');
select t.expect_editions('language removed', '{ch1:5,ch1:900}');
select t.expect_written('language added back', $$select t.save_story(5, '{900,901}')$$, '{ch1:901}');
select t.expect('an edition added back starts unpublished', (t.edition('ch1', 901)).published_hash is null and t.pending() = '{ch1:901}');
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

-- Readers: the table is read-only and shows visible chapters; the keys routine gives, for each asked chapter, the hash readers may
-- fetch: the asked language once it is published, else the original (STY-103). Language 901 is left unpublished on purpose.
insert into t.ids values ('ch4', public.fc_stories_save_chapter(null, t.id('story'), 'Four'));
select public.fc_stories_save_chapter_content(t.id('ch4'), jsonb_build_array(jsonb_build_object('id', t.block(8), 'kind', 'text', 'text', 'Draft.')));
select t.expect('the original is published', t.publish_one('ch1', 5));
select t.expect('one translation is published', t.publish_one('ch1', 900));
select t.expect('the other translation waits', t.pending() = '{ch1:901}');
select set_config('t.hash_901', (t.edition('ch1', 901)).content_hash, true);
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect('a reader sees the editions', (select count(*) = 3 from public.story_chapter_editions));
select t.expect('the asked language', (select count(*) = 1 and bool_and(k.chapter_id = t.id('ch1') and k.language_id = 900
    and k.published_hash = (t.edition('ch1', 900)).published_hash and k.published_byte_size = (t.edition('ch1', 900)).published_byte_size)
  from public.fc_stories_list_chapter_edition_keys(array[t.id('ch1')], 900::smallint) k));
select t.expect('a language not published yet gives the original', (select array_agg(k.language_id) = '{5}'
  from public.fc_stories_list_chapter_edition_keys(array[t.id('ch1')], 901::smallint) k));
select t.expect('a language the story does not have gives the original', (select array_agg(k.language_id) = '{5}'
  from public.fc_stories_list_chapter_edition_keys(array[t.id('ch1')], 902::smallint) k));
select t.expect('no language gives the original', (select array_agg(k.published_hash) = array[(t.edition('ch1', 5)).published_hash]
  from public.fc_stories_list_chapter_edition_keys(array[t.id('ch1')], null) k));
select t.expect('a draft or unknown chapter is left out, not reported', (select array_agg(k.chapter_id) = array[t.id('ch1')]
  from public.fc_stories_list_chapter_edition_keys(array[t.id('ch4'), t.id('ch1'), gen_random_uuid(), t.id('ch1')], 900::smallint) k));
select t.expect('no chapter asked, no key', not exists (select 1 from public.fc_stories_list_chapter_edition_keys('{}', 900::smallint))
  and not exists (select 1 from public.fc_stories_list_chapter_edition_keys(null, 900::smallint)));
select t.expect_error($$select * from public.fc_stories_list_chapter_edition_keys(array(select gen_random_uuid() from generate_series(1, 201)), 900::smallint)$$, '22023');
select t.expect_error($$update public.story_chapter_editions set content_hash = repeat('0', 64)$$, '42501');
select t.expect_error($$delete from public.story_chapter_editions$$, '42501');
select t.expect_error($$insert into public.story_chapter_editions (chapter_id, language_id, story_id, content_hash, byte_size)
  values (t.id('ch4'), 5, t.id('story'), repeat('0', 64), 1)$$, '42501');
select t.expect_error($$select private.fc_stories_rebuild_chapter_editions(t.id('ch1'))$$, '42501');
select t.expect_error($$select * from public.fc_stories_list_unpublished_chapter_editions(1)$$, '42501');
select t.expect_error($$select public.fc_stories_mark_chapter_edition_published(t.id('ch1'), 901::smallint, repeat('0', 64))$$, '42501');
select t.as_user('');
select t.expect_error($$select * from public.fc_stories_list_chapter_edition_keys(array[t.id('ch1')], 5::smallint)$$, '42501');
reset role;
-- The publisher is the service role: it reads the queue and records, and nothing else of the index is its to write.
set local role service_role;
select t.expect('the service role reads the queue', (select count(*) = 1 from public.fc_stories_list_unpublished_chapter_editions(5)));
select t.expect('the service role records a publication',
  public.fc_stories_mark_chapter_edition_published(t.id('ch1'), 901::smallint, current_setting('t.hash_901')) is true);
reset role;
select t.expect('everything is published', t.pending() = '{}');

-- Section 6.1, the scheduler: while an edition waits, one call a minute to the publisher (the media Edge Function) with what the
-- Vault holds. The Vault and pg_net are stand-ins inside this transaction.
create schema vault;
create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
create schema net;
create table net.http_request_queue (id bigserial primary key, url text, headers jsonb, body jsonb, timeout_milliseconds integer);
create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds integer) returns bigint language sql as $$
  insert into net.http_request_queue (url, headers, body, timeout_milliseconds) values (url, headers, body, timeout_milliseconds) returning id
$$;
create function t.secrets(p_without text default null) returns void language sql as $$
  delete from vault.decrypted_secrets;
  insert into vault.decrypted_secrets
  select s.name, s.value from (values ('story_editions_publish_url', 'https://example.test/functions/v1/media'),
    ('story_editions_publish_secret', 'publish-secret'), ('story_editions_publish_jwt', 'gateway.jwt')) s (name, value)
  where s.name is distinct from p_without
$$;
select t.secrets();
select t.expect('nothing waits, so nothing is called', public.fc_stories_dispatch_edition_publish() is false
  and (select count(*) = 0 from net.http_request_queue));
insert into t.notes values ('published before the sweep', (t.edition('ch1', 900)).published_hash);
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_save_chapter_content(t.id('ch1'), t.blocks('The sun sat.', 'S900 swept', 'Still none.', '', false));
select t.expect('the saved editions wait for the scheduler', t.pending() = '{ch1:5,ch1:900,ch1:901}');
-- A copy of the database that lacks a secret never calls another project's function.
select t.secrets('story_editions_publish_url');
select t.expect('no URL, no call', public.fc_stories_dispatch_edition_publish() is false);
select t.secrets('story_editions_publish_secret');
select t.expect('no shared secret, no call', public.fc_stories_dispatch_edition_publish() is false);
select t.secrets('story_editions_publish_jwt');
select t.expect('no gateway token, no call', public.fc_stories_dispatch_edition_publish() is false);
select t.expect('nothing was queued', (select count(*) = 0 from net.http_request_queue));
select t.secrets();
select t.expect('an edition waits and the Vault is complete', public.fc_stories_dispatch_edition_publish() is true);
select t.expect('exactly one call, to the publisher, with the gateway token and the shared secret', (select count(*) = 1
    and bool_and(q.url = 'https://example.test/functions/v1/media'
      and q.headers = jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer gateway.jwt', 'x-cleanup-secret', 'publish-secret')
      and q.body = '{"action": "publish-story-editions"}'::jsonb and q.timeout_milliseconds = 60000)
  from net.http_request_queue q));
-- pg_net refusing the call is a warning in the log, never an error of the cron job.
create or replace function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds integer) returns bigint language plpgsql as $$
begin
  raise exception 'pg_net is not available';
end;
$$;
select t.expect('a failing call is reported as not sent', public.fc_stories_dispatch_edition_publish() is false);
set local role authenticated;
select t.expect_error($$select public.fc_stories_dispatch_edition_publish()$$, '42501');
reset role;

-- Section 6.1, the sweep of object storage: only a hash that no edition has as its content hash or its published hash may be
-- deleted. Here every edition of ch1 waits, so each has two hashes in use: the document readers have and the one to upload.
select set_config('t.hash_content', (t.edition('ch1', 900)).content_hash, true), set_config('t.hash_published', (t.edition('ch1', 900)).published_hash, true);
select t.expect('the edition has two different hashes', current_setting('t.hash_content') <> current_setting('t.hash_published')
  and current_setting('t.hash_published') = (select value from t.notes where name = 'published before the sweep'));
set local role service_role;
select t.expect('a hash in use is kept, an unknown one is listed once', (select array_agg(h) = array[repeat('a', 64)]
  from public.fc_stories_list_unreferenced_edition_hashes(
    array[current_setting('t.hash_content'), repeat('a', 64), current_setting('t.hash_published'), null, repeat('a', 64)]) h));
select t.expect('no hash asked, none listed', not exists (select 1 from public.fc_stories_list_unreferenced_edition_hashes('{}'))
  and not exists (select 1 from public.fc_stories_list_unreferenced_edition_hashes(null)));
select t.expect('a thousand hashes are answered', (select count(*) = 1000
  from public.fc_stories_list_unreferenced_edition_hashes(array(select md5(n::text) || md5(n::text) from generate_series(1, 1000) n))));
select t.expect_error($$select * from public.fc_stories_list_unreferenced_edition_hashes(array(select md5(n::text) || md5(n::text) from generate_series(1, 1001) n))$$, '22023');
reset role;
set local role authenticated;
select t.expect_error($$select * from public.fc_stories_list_unreferenced_edition_hashes(array[repeat('a', 64)])$$, '42501');
reset role;
-- Two statements on purpose: t.pending() is STABLE, so in the statement that publishes it would still see the rows waiting.
select t.expect('the waiting editions are published', t.publish() = 3);
select t.expect('nothing waits after the scheduler tests', t.pending() = '{}');
select t.expect('the hash readers no longer have may go', (select array_agg(h) = array[current_setting('t.hash_published')]
  from public.fc_stories_list_unreferenced_edition_hashes(array[current_setting('t.hash_content'), current_setting('t.hash_published')]) h));

-- The second lock: were a row left behind for a hidden chapter, the policy still keeps it from readers.
alter table public.story_chapters disable trigger trg_story_chapters__after_update_editions;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_chapter_status(t.id('ch1'), 'hidden');
select t.expect('the rows were left behind on purpose', (select count(*) = 3 from public.story_chapter_editions));
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect('a reader does not see them', (select count(*) = 0 from public.story_chapter_editions));
select t.expect('nor gets a key for them', not exists (select 1 from public.fc_stories_list_chapter_edition_keys(array[t.id('ch1')], 5::smallint)));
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
