-- WBS-EBK-PRD-01: Ebook tables, visibility cascade, RLS isolation, atomic revision publish,
-- plug-and-play audio track binding, EB12 media protection, and learner offline-first merge.
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 learner A  ...e3 learner B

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

create function t.as_user(uid text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid, true)
$$;
grant execute on function t.as_user(text) to public;

alter role service_role bypassrls;
grant all on all tables in schema public to service_role;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'ebook-editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'ebook-learner-a@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'ebook-learner-b@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor');

insert into public.languages (id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind)
values
  (910, 'ko-ebk', 'kor', 'ko', 'Korean Ebook', '한국어', 'ko-KR', 1, 10, 'ltr', 'language'),
  (911, 'vi-ebk', 'vie', 'vi', 'Vietnamese Ebook', 'Tiếng Việt', 'vi-VN', 1, 10, 'ltr', 'language'),
  (912, 'en-ebk', 'eng', 'en', 'English Ebook', 'English', 'en-US', 1, 10, 'ltr', 'language')
on conflict (id) do nothing;

-- Media assets for testing:
-- a1: published cover image
-- a2: draft image (unpublished)
-- a3: published revision image (used in r1 only -> historical once r2 publishes)
-- a4: published revision image (used in r2)
-- a5: published audio track
-- a6: draft audio track
-- a7: published image used to verify archive -> unpublish -> re-publish guard
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at, module) values
  ('10000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000a1.webp', 'image', 'image/webp', 1000, 'book-cover.webp', 'published', now(), 'ebooks'),
  ('10000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-0000000000a2.webp', 'image', 'image/webp', 1000, 'draft-img.webp', 'draft', null, 'ebooks'),
  ('10000000-0000-4000-8000-0000000000a3', '10000000-0000-4000-8000-0000000000a3.webp', 'image', 'image/webp', 1000, 'r1-figure.webp', 'published', now(), 'ebooks'),
  ('10000000-0000-4000-8000-0000000000a4', '10000000-0000-4000-8000-0000000000a4.webp', 'image', 'image/webp', 1000, 'r2-figure.webp', 'published', now(), 'ebooks'),
  ('10000000-0000-4000-8000-0000000000a5', '10000000-0000-4000-8000-0000000000a5.mp3', 'audio', 'audio/mpeg', 5000, 'u1-track-01.mp3', 'published', now(), 'ebooks'),
  ('10000000-0000-4000-8000-0000000000a6', '10000000-0000-4000-8000-0000000000a6.mp3', 'audio', 'audio/mpeg', 5000, 'u1-track-draft.mp3', 'draft', null, 'ebooks'),
  ('10000000-0000-4000-8000-0000000000a7', '10000000-0000-4000-8000-0000000000a7.webp', 'image', 'image/webp', 1000, 'republish-guard.webp', 'published', now(), 'ebooks');

create table t.ids (name text primary key, id uuid);
grant all on t.ids to public;

-- ============================================================================
-- 0. PowerSync publication membership check (drafts strictly excluded)
-- ============================================================================
do $$ begin
  assert not exists (
    select 1 from pg_publication_tables
    where pubname = 'powersync' and schemaname = 'public' and tablename = 'ebook_chapter_drafts'
  ), 'ebook_chapter_drafts must NEVER be in powersync publication';

  assert (
    select count(*) from pg_publication_tables
    where pubname = 'powersync' and schemaname = 'public'
      and tablename in (
        'ebook_series', 'ebooks', 'ebook_translation_languages', 'ebook_deck_links',
        'ebook_chapters', 'ebook_chapter_revisions', 'ebook_chapter_translation_revisions',
        'ebook_sheet_profiles', 'ebook_audio_tracks',
        'user_ebook_library', 'user_ebook_book_progress', 'user_ebook_chapter_progress', 'user_ebook_answers'
      )
  ) = 13, 'all 13 synced ebook tables must be in powersync publication';
end $$;

-- ============================================================================
-- 1. Negative checks: anon and learner blocked from admin RPCs & direct writes
-- ============================================================================
set local role anon;
select t.expect_error($q$select * from public.ebook_series$q$, '42501');
select t.expect_error($q$select * from public.ebook_chapter_drafts$q$, '42501');
select t.expect_error($q$select * from public.user_ebook_answers$q$, '42501');
reset role;

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error($q$select public.fc_ebooks_upsert_series(null, 's1', 'Series 1', '', 910::smallint, null, 'draft', 0)$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_upsert_book(null, gen_random_uuid(), 'b1', 'Book 1', 'A1', 'korean-general-v1', 'crafted', 910::smallint, null, 'public_authenticated', 'draft')$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_publish_book(gen_random_uuid())$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_set_translation_language(gen_random_uuid(), 911::smallint, 'published', 1)$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_upsert_chapter(null, gen_random_uuid(), 1, 'Ch 1', '1-10', 'draft')$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_save_chapter_draft(gen_random_uuid(), 1, '1.0.0', '{}'::jsonb, '{}'::jsonb, '{}'::uuid[], 'h1')$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_publish_chapter_revision(gen_random_uuid(), null, 'h1', 'k1', '[]'::jsonb)$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_upsert_audio_track_slot(gen_random_uuid(), null, 'tr-1', 'Track 1')$q$, '42501');
select t.expect_error($q$select public.fc_ebooks_attach_audio_track_media(gen_random_uuid(), 'tr-1', null, null)$q$, '42501');
select t.expect_error($q$insert into public.ebook_series (slug, title, language_id) values ('x', 'X', 910)$q$, '42501');
select t.expect_error($q$insert into public.ebook_chapter_drafts (chapter_id, document_json, candidate_hash) values (gen_random_uuid(), '{}'::jsonb, 'h')$q$, '42501');

-- ============================================================================
-- 2. Editor authors series -> book -> chapter -> draft, atomic publish r1
-- ============================================================================
select t.as_user('00000000-0000-4000-8000-0000000000e1');

-- Publishing series with draft cover fails (23514).
select t.expect_error($q$select public.fc_ebooks_upsert_series(null, 'korean-gen', 'Korean General', 'Desc', 910::smallint, '10000000-0000-4000-8000-0000000000a2', 'published', 1)$q$, '23514');

insert into t.ids values (
  'series',
  public.fc_ebooks_upsert_series(null, 'korean-gen', 'Korean General', 'Beginner series', 910::smallint, '10000000-0000-4000-8000-0000000000a1', 'draft', 1)
);
-- A new book has no chapter, so it cannot start as published.
select t.expect_error(format($q$select public.fc_ebooks_upsert_book(null, %L, 'korean-gen-1', 'Korean General 1', '1A', 'korean-general/book-1', 'crafted', 910::smallint, null, 'public_authenticated', 'published')$q$,
  (select id from t.ids where name = 'series')), '23514');
insert into t.ids values (
  'book',
  public.fc_ebooks_upsert_book(
    null, (select id from t.ids where name = 'series'), 'korean-gen-1', 'Korean General 1', '1A',
    'korean-general/book-1', 'crafted', 910::smallint, '10000000-0000-4000-8000-0000000000a1',
    'public_authenticated', 'draft'
  )
);
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 911::smallint, 'published', 1);
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 912::smallint, 'draft', 2);

insert into t.ids values (
  'ch1',
  public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book'), 1, 'Unit 1: Greetings', '12-24', 'draft')
);

-- Cannot mark chapter published before a revision exists.
select t.expect_error(format($q$select public.fc_ebooks_upsert_chapter(%L, %L, 1, 'Unit 1: Greetings', '12-24', 'published')$q$,
  (select id from t.ids where name = 'ch1'), (select id from t.ids where name = 'book')), '23514');

-- Save draft referencing UNPUBLISHED media a2 -> publish MUST fail with 23514.
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch1'), 1, '1.0.0',
  '{"blocks":[{"id":"b1","type":"exercise","exerciseVersion":1}]}'::jsonb,
  '{"911":{"b1":"Chao hoi"},"en-ebk":{"b1":"Greetings"}}'::jsonb,
  array['10000000-0000-4000-8000-0000000000a2']::uuid[],
  'hash-bad-media'
);
select t.expect_error(format($q$select public.fc_ebooks_publish_chapter_revision(%L, null, 'hash-bad-media', 'idem-bad', '[]'::jsonb)$q$,
  (select id from t.ids where name = 'ch1')), '23514');

-- Save valid draft referencing published media a3.
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch1'), 1, '1.0.0',
  '{"blocks":[{"id":"b1","type":"exercise","exerciseVersion":1}]}'::jsonb,
  '{"911":{"b1":"Chao hoi","chapter:title":" Bai 1: Chao hoi "},"en-ebk":{"b1":"Greetings","chapter:title":" "}}'::jsonb,
  array['10000000-0000-4000-8000-0000000000a3']::uuid[],
  'hash-r1'
);

-- Candidate hash mismatch -> 40001; expected_published_revision_id mismatch -> 40001.
select t.expect_error(format($q$select public.fc_ebooks_publish_chapter_revision(%L, null, 'wrong-hash', 'idem-r1', '[]'::jsonb)$q$,
  (select id from t.ids where name = 'ch1')), '40001');
select t.expect_error(format($q$select public.fc_ebooks_publish_chapter_revision(%L, %L, 'hash-r1', 'idem-r1', '[]'::jsonb)$q$,
  (select id from t.ids where name = 'ch1'), gen_random_uuid()), '40001');

-- Publish r1 with one declared audio track slot.
insert into t.ids values (
  'r1',
  public.fc_ebooks_publish_chapter_revision(
    (select id from t.ids where name = 'ch1'), null, 'hash-r1', 'idem-r1',
    '[{"track_key":"u1-listen-1","label":"Track 01"}]'::jsonb
  )
);

-- Idempotent retry with same idempotency_key returns exact same revision id and creates no duplicate.
do $$
declare
  v_retry uuid;
  v_r1 uuid := (select id from t.ids where name = 'r1');
  v_ch1 uuid := (select id from t.ids where name = 'ch1');
begin
  v_retry := public.fc_ebooks_publish_chapter_revision(v_ch1, null, 'hash-r1', 'idem-r1', '[]'::jsonb);
  assert v_retry = v_r1, 'idempotent retry must return existing revision id';
  assert (select count(*) from public.ebook_chapter_revisions where chapter_id = v_ch1) = 1, 'no duplicate revision row';
  assert (select count(*) from public.ebook_chapter_translation_revisions where revision_id = v_r1) = 2, 'both 911 and en-ebk translations published';
  assert (select status from public.ebook_audio_tracks where ebook_id = (select id from t.ids where name = 'book') and track_key = 'u1-listen-1') = 'pending', 'audio track slot starts pending';
  assert (select title = 'Unit 1: Greetings' and title_translations = jsonb_build_object('vi-ebk', 'Bai 1: Chao hoi') from public.ebook_chapters where id = v_ch1),
    'the translated title is kept by language code, a blank one is left out, the printed title stays';
end $$;

-- Publishing the whole book: refused without a published chapter or a published translation language, by the action and by the form alike.
insert into t.ids values ('book_empty', public.fc_ebooks_upsert_book(
  null, (select id from t.ids where name = 'series'), 'korean-empty', 'Empty Book', '1Z',
  'korean-general/book-1', 'crafted', 910::smallint, null, 'public_authenticated', 'draft'
));
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book_empty'), 911::smallint, 'published', 1);
insert into t.ids values ('ch_empty', public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book_empty'), 1, 'Draft only', '1-2', 'draft'));
reset role;
create function t.publish_refusal(p_sql text) returns text language plpgsql as $$
declare
  v_hint text;
begin
  execute p_sql;
  return 'accepted';
exception when check_violation then
  get stacked diagnostics v_hint = pg_exception_hint;
  return v_hint;
end;
$$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
  v_empty uuid := (select id from t.ids where name = 'book_empty');
  v_series uuid := (select id from t.ids where name = 'series');
  v_form text := 'select public.fc_ebooks_upsert_book(%L, %L, %L, %L, %L, %L, %L, 910::smallint, null, %L, %L)';
begin
  assert t.publish_refusal(format('select public.fc_ebooks_publish_book(%L)', v_empty)) = 'ebook_without_published_chapter', 'a book with only a draft chapter is refused';
  assert t.publish_refusal(format(v_form, v_empty, v_series, 'korean-empty', 'Empty Book', '1Z', 'korean-general/book-1', 'crafted', 'public_authenticated', 'published')) = 'ebook_without_published_chapter', 'the form cannot go around the check';

  perform public.fc_ebooks_set_translation_language(v_book, 911::smallint, 'draft', 1);
  assert t.publish_refusal(format('select public.fc_ebooks_publish_book(%L)', v_book)) = 'ebook_without_published_language', 'a book with no published translation language is refused';
  assert (select status from public.ebooks where id = v_book) = 'draft', 'a refused book stays a draft';
  perform public.fc_ebooks_set_translation_language(v_book, 911::smallint, 'published', 1);

  assert public.fc_ebooks_publish_book(v_book) = v_book, 'publishing returns the book';
  assert (select status = 'published' and published_at is not null and title = 'Korean General 1' from public.ebooks where id = v_book), 'only the status changes';
  assert public.fc_ebooks_publish_book(v_book) = v_book, 'publishing twice is harmless';
end $$;
select t.expect_error($q$select public.fc_ebooks_publish_book(gen_random_uuid())$q$, '22023');

-- A published book keeps saving its details even when it no longer meets the check (cover and setup tools send the current status back).
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
begin
  perform public.fc_ebooks_set_translation_language(v_book, 911::smallint, 'draft', 1);
  perform public.fc_ebooks_upsert_book(v_book, (select id from t.ids where name = 'series'), 'korean-gen-1', 'Korean General 1', '1A',
    'korean-general/book-1', 'crafted', 910::smallint, '10000000-0000-4000-8000-0000000000a1', 'public_authenticated', 'published');
  perform public.fc_ebooks_set_translation_language(v_book, 911::smallint, 'published', 1);
end $$;

-- A cover that is still a draft refuses the whole book.
reset role;
update public.ebooks set status = 'draft', cover_media_id = '10000000-0000-4000-8000-0000000000a2' where id = (select id from t.ids where name = 'book');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
begin
  assert t.publish_refusal(format('select public.fc_ebooks_publish_book(%L)', v_book)) = 'ebook_cover_not_published', 'a draft cover is refused';
end $$;
reset role;
update public.ebooks set cover_media_id = '10000000-0000-4000-8000-0000000000a1' where id = (select id from t.ids where name = 'book');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_publish_book((select id from t.ids where name = 'book'));

-- Immutability check (as postgres to bypass RLS/grant checks and hit the trigger directly).
reset role;
select t.expect_error(format($q$update public.ebook_chapter_revisions set content_hash = 'tampered' where id = %L$q$, (select id from t.ids where name = 'r1')), '23514');
select t.expect_error(format($q$delete from public.ebook_chapter_revisions where id = %L$q$, (select id from t.ids where name = 'r1')), '23514');
select t.expect_error(format($q$update public.ebook_chapter_translation_revisions set translations_json = '{}'::jsonb where revision_id = %L$q$, (select id from t.ids where name = 'r1')), '23514');
select t.expect_error(format($q$delete from public.ebook_chapter_translation_revisions where revision_id = %L$q$, (select id from t.ids where name = 'r1')), '23514');

-- ============================================================================
-- 3. Visibility parent-chain cascade & RLS learner checks
-- ============================================================================
-- Series is STILL draft -> book.is_visible = false, chapter.is_visible = false, learner sees 0 rows.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert (select count(*) from public.ebook_series) = 0, 'draft series hidden from learner';
  assert (select count(*) from public.ebooks) = 0, 'book in draft series hidden from learner';
  assert (select count(*) from public.ebook_chapters) = 0, 'chapter in draft series hidden from learner';
  assert (select count(*) from public.ebook_chapter_revisions) = 0, 'revision in draft series hidden from learner';
  assert (select count(*) from public.ebook_chapter_drafts) = 0, 'drafts always return 0 rows for learner';
  assert (select count(*) from public.ebook_audio_tracks) = 0, 'audio track in draft series hidden from learner';
end $$;

-- Editor publishes series -> visibility cascades down to book, chapter, and published translation language (911), NOT draft language (912).
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_upsert_series(
  (select id from t.ids where name = 'series'), 'korean-gen', 'Korean General', 'Beginner series',
  910::smallint, '10000000-0000-4000-8000-0000000000a1', 'published', 1
);
do $$ begin
  assert (select is_visible from public.ebooks where id = (select id from t.ids where name = 'book')), 'ebook is_visible cascaded to true';
  assert (select is_visible from public.ebook_chapters where id = (select id from t.ids where name = 'ch1')), 'chapter is_visible cascaded to true';
  assert (select is_visible from public.ebook_translation_languages where ebook_id = (select id from t.ids where name = 'book') and language_id = 911), 'published translation language visible';
  assert not (select is_visible from public.ebook_translation_languages where ebook_id = (select id from t.ids where name = 'book') and language_id = 912), 'draft translation language stays hidden';
end $$;

-- Learner now sees visible book, chapter, r1, translation 911 (NOT 912), and pending audio slot, STILL 0 drafts.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert (select count(*) from public.ebook_series) = 1, 'learner sees published series';
  assert (select count(*) from public.ebooks) = 1, 'learner sees visible public_authenticated book';
  assert (select count(*) from public.ebook_chapters) = 1, 'learner sees visible chapter';
  assert (select count(*) from public.ebook_chapter_revisions) = 1, 'learner sees published revision';
  assert (select count(*) from public.ebook_chapter_translation_revisions) = 1, 'learner sees ONLY published translation language 911';
  assert (select count(*) from public.ebook_audio_tracks) = 1, 'learner sees pending audio slot of visible book';
  assert (select count(*) from public.ebook_chapter_drafts) = 0, 'learner still sees 0 drafts';
end $$;

-- Access mode check: switching book to class_assigned hides book/chapters/revisions/audio from learner.
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_upsert_book(
  (select id from t.ids where name = 'book'), (select id from t.ids where name = 'series'),
  'korean-gen-1', 'Korean General 1', '1A', 'korean-general/book-1', 'crafted',
  910::smallint, '10000000-0000-4000-8000-0000000000a1', 'class_assigned', 'published'
);
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert (select count(*) from public.ebooks) = 0, 'class_assigned book hidden from general learner';
  assert (select count(*) from public.ebook_chapters) = 0, 'chapters of class_assigned book hidden';
  assert (select count(*) from public.ebook_chapter_revisions) = 0, 'revisions of class_assigned book hidden';
  assert (select count(*) from public.ebook_audio_tracks) = 0, 'audio of class_assigned book hidden';
end $$;

-- Restore public_authenticated.
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_upsert_book(
  (select id from t.ids where name = 'book'), (select id from t.ids where name = 'series'),
  'korean-gen-1', 'Korean General 1', '1A', 'korean-general/book-1', 'crafted',
  910::smallint, '10000000-0000-4000-8000-0000000000a1', 'public_authenticated', 'published'
);

-- ============================================================================
-- 4. Learner answers on r1, then r2 & r3 published -> offline merge + EB12
-- ============================================================================
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
  v_ch1 uuid := (select id from t.ids where name = 'ch1');
  v_r1 uuid := (select id from t.ids where name = 'r1');
  v_id text;
  v_result jsonb;
begin
  -- Library add, soft-delete, stale add ignored (Fix 5), newer re-add
  v_id := public.fc_ebooks_upsert_library(v_book, now() - interval '1 hour', null);
  assert v_id = '00000000-0000-4000-8000-0000000000e2:' || v_book::text, 'deterministic library id';
  perform public.fc_ebooks_upsert_library(v_book, now() - interval '1 hour', now() - interval '30 minutes');
  assert (select deleted_at is not null from public.user_ebook_library where id = v_id), 'library soft-deleted';
  perform public.fc_ebooks_upsert_library(v_book, now() - interval '45 minutes', null);
  assert (select deleted_at is not null from public.user_ebook_library where id = v_id), 'older add must NOT resurrect newer soft-delete';
  perform public.fc_ebooks_upsert_library(v_book, now() - interval '10 minutes', null);
  assert (select deleted_at is null from public.user_ebook_library where id = v_id), 'newer re-add clears deleted_at';

  -- Book progress LWW by read_at
  perform public.fc_ebooks_upsert_book_progress(v_book, v_ch1, 'p2', 'b2', now() - interval '10 minutes');
  perform public.fc_ebooks_upsert_book_progress(v_book, v_ch1, 'p1', 'b1', now() - interval '20 minutes');
  assert (select page_id from public.user_ebook_book_progress where ebook_id = v_book) = 'p2', 'older book progress ignored';

  -- Chapter progress: monotonic completion_pct + LWW anchor
  perform public.fc_ebooks_upsert_chapter_progress(v_book, v_ch1, v_r1, 'p2', 'b2', 10, 2, 80::smallint, now() - interval '20 minutes');
  perform public.fc_ebooks_upsert_chapter_progress(v_book, v_ch1, v_r1, 'p1', 'b1', 5, 1, 40::smallint, now() - interval '10 minutes');
  assert (select completion_pct from public.user_ebook_chapter_progress where chapter_id = v_ch1) = 80, 'completion_pct stays monotonic (80)';
  assert (select page_id from public.user_ebook_chapter_progress where chapter_id = v_ch1) = 'p1', 'newer read_at updates anchor';
  perform public.fc_ebooks_upsert_chapter_progress(v_book, v_ch1, v_r1, 'p3', 'b3', 30, 3, 95::smallint, now() - interval '30 minutes');
  assert (select completion_pct from public.user_ebook_chapter_progress where chapter_id = v_ch1) = 95, 'higher completion_pct still merges monotonically';
  assert (select page_id from public.user_ebook_chapter_progress where chapter_id = v_ch1) = 'p1', 'older read_at does not regress anchor';

  -- Answer on r1 (exercise_version = 1) at t = -30m
  v_id := public.fc_ebooks_upsert_answer(
    v_book, v_ch1, v_r1, 1, 'b1', 'q1', '{"choice":"A"}'::jsonb, true, false, now() - interval '30 minutes', null
  );
  assert v_id = '00000000-0000-4000-8000-0000000000e2:' || v_ch1::text || ':b1:q1:1', 'the earlier contract still returns the answer id as text';
  assert pg_typeof(public.fc_ebooks_upsert_answer(
    v_book, v_ch1, v_r1, 1, 'b1', 'q0', '{"choice":"A"}'::jsonb, false, null, now() - interval '31 minutes', null
  ))::text = 'text', 'fc_ebooks_upsert_answer keeps returning text for clients released before record_answer_event';
  v_result := public.fc_ebooks_record_answer_event(
    v_book, v_ch1, v_r1, 1, 'b1', 'q0', '{"choice":"B"}'::jsonb, false, null, now() - interval '29 minutes', null, 'ev-q0-1'
  );
  assert v_result ->> 'id' = '00000000-0000-4000-8000-0000000000e2:' || v_ch1::text || ':b1:q0:1', 'record_answer_event returns the same id';
  assert v_result ->> 'status' = 'accepted', 'a new answer event is accepted';
  perform t.expect_error(format($q$select public.fc_ebooks_record_answer_event(%L, %L, %L, 1, 'b1', 'q0', '{}'::jsonb, false, null, now(), null, '  ')$q$, v_book, v_ch1, v_r1), '22023');

  -- Reject colons in block_id / item_id (Fix 4)
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_answer(%L, %L, %L, 1, 'b:1', 'q1', '{}'::jsonb, false, null, now(), null)$q$, v_book, v_ch1, v_r1), '22023');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_answer(%L, %L, %L, 1, 'b1', 'q:1', '{}'::jsonb, false, null, now(), null)$q$, v_book, v_ch1, v_r1), '22023');
  perform t.expect_error(format($q$insert into public.user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json) values ('bad-colon', '00000000-0000-4000-8000-0000000000e2', %L, %L, %L, 1, 'b:1', 'q2', '{}'::jsonb)$q$, v_book, v_ch1, v_r1), '42501');

  -- Answers are written only through fc_ebooks_upsert_answer: a direct INSERT or UPDATE of one's own row is refused.
  perform t.expect_error(format($q$insert into public.user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json) values (%L, '00000000-0000-4000-8000-0000000000e2', %L, %L, %L, 1, 'b2', 'q2', '{"choice":"D"}'::jsonb)$q$,
    '00000000-0000-4000-8000-0000000000e2:' || v_ch1::text || ':b2:q2:1', v_book, v_ch1, v_r1), '42501');
  perform t.expect_error($q$update public.user_ebook_answers set answer_json = '{"choice":"Z"}'::jsonb where block_id = 'b1'$q$, '42501');
end $$;

-- Learner B isolation: sees 0 rows of Learner A and cannot insert as Learner A.
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin
  assert (select count(*) from public.user_ebook_library) = 0, 'cross-user library isolated';
  assert (select count(*) from public.user_ebook_book_progress) = 0, 'cross-user book progress isolated';
  assert (select count(*) from public.user_ebook_chapter_progress) = 0, 'cross-user chapter progress isolated';
  assert (select count(*) from public.user_ebook_answers) = 0, 'cross-user answers isolated';
end $$;
select t.expect_error(format($q$insert into public.user_ebook_library (id, user_id, ebook_id) values ('spoof', '00000000-0000-4000-8000-0000000000e2', %L)$q$,
  (select id from t.ids where name = 'book')), '42501');

-- ============================================================================
-- 5. Plug-and-play audio attachment + republish r2 & r3 + EB12 protection
-- ============================================================================
select t.as_user('00000000-0000-4000-8000-0000000000e1');

-- Reject unpublished audio (a6) and non-audio published image (a1)
select t.expect_error(format($q$select public.fc_ebooks_attach_audio_track_media(%L, 'u1-listen-1', '10000000-0000-4000-8000-0000000000a6', 42000)$q$,
  (select id from t.ids where name = 'book')), '23514');
select t.expect_error(format($q$select public.fc_ebooks_attach_audio_track_media(%L, 'u1-listen-1', '10000000-0000-4000-8000-0000000000a1', 42000)$q$,
  (select id from t.ids where name = 'book')), '23514');

-- Attach published audio a5 without creating a new chapter revision!
select public.fc_ebooks_attach_audio_track_media(
  (select id from t.ids where name = 'book'), 'u1-listen-1', '10000000-0000-4000-8000-0000000000a5', 42000
);
do $$ begin
  assert (select count(*) from public.ebook_chapter_revisions where chapter_id = (select id from t.ids where name = 'ch1')) = 1,
    'attaching audio does NOT create a new chapter revision';
  assert (select status from public.ebook_audio_tracks where ebook_id = (select id from t.ids where name = 'book') and track_key = 'u1-listen-1') = 'published',
    'audio track transitions to published';
end $$;

-- Publish r2 (typo fix, still exercise_version = 1, media switches from a3 -> a4; audio track slot re-declared -> MUST preserve a5!)
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch1'), 1, '1.0.0',
  '{"blocks":[{"id":"b1","type":"exercise","exerciseVersion":1,"text":"fixed"}]}'::jsonb,
  '{"911":{"b1":"Chao hoi (sua)"}}'::jsonb,
  array['10000000-0000-4000-8000-0000000000a4']::uuid[],
  'hash-r2'
);
insert into t.ids values (
  'r2',
  public.fc_ebooks_publish_chapter_revision(
    (select id from t.ids where name = 'ch1'),
    (select id from t.ids where name = 'r1'),
    'hash-r2', 'idem-r2',
    '[{"track_key":"u1-listen-1","label":"Track 01 (Updated Label)"}]'::jsonb
  )
);
do $$ begin
  assert (select media_asset_id from public.ebook_audio_tracks where ebook_id = (select id from t.ids where name = 'book') and track_key = 'u1-listen-1') = '10000000-0000-4000-8000-0000000000a5',
    'republishing chapter preserves already-attached audio media_asset_id';
  assert (select label from public.ebook_audio_tracks where ebook_id = (select id from t.ids where name = 'book') and track_key = 'u1-listen-1') = 'Track 01 (Updated Label)',
    'republishing chapter updates track label';
end $$;

-- Publish r3 (exercise restructured -> exercise_version = 2)
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch1'), 1, '1.0.0',
  '{"blocks":[{"id":"b1","type":"exercise","exerciseVersion":2}]}'::jsonb,
  '{"911":{"b1":"Chao hoi v2"}}'::jsonb,
  array['10000000-0000-4000-8000-0000000000a4']::uuid[],
  'hash-r3'
);
insert into t.ids values (
  'r3',
  public.fc_ebooks_publish_chapter_revision(
    (select id from t.ids where name = 'ch1'),
    (select id from t.ids where name = 'r2'),
    'hash-r3', 'idem-r3', '[]'::jsonb
  )
);

-- Learner A offline r1 -> r2 -> r3 answer merge & out-of-order client_event_at checks
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
  v_ch1 uuid := (select id from t.ids where name = 'ch1');
  v_r1 uuid := (select id from t.ids where name = 'r1');
  v_r2 uuid := (select id from t.ids where name = 'r2');
  v_r3 uuid := (select id from t.ids where name = 'r3');
begin
  -- Update same exercise_version = 1 on r2 at t = -20m
  perform public.fc_ebooks_upsert_answer(v_book, v_ch1, v_r2, 1, 'b1', 'q1', '{"choice":"B"}'::jsonb, true, true, now() - interval '20 minutes', null);
  assert (select answer_json ->> 'choice' from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b1' and item_id = 'q1' and exercise_version = 1) = 'B', 'newer event on r2 updates v1';

  -- Out-of-order older event from r1 at t = -25m MUST be ignored
  perform public.fc_ebooks_upsert_answer(v_book, v_ch1, v_r1, 1, 'b1', 'q1', '{"choice":"STALE"}'::jsonb, false, false, now() - interval '25 minutes', null);
  assert (select answer_json ->> 'choice' from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b1' and item_id = 'q1' and exercise_version = 1) = 'B', 'older client_event_at never overwrites newer event';

  -- Answer on r3 (exercise_version = 2) creates separate row
  perform public.fc_ebooks_upsert_answer(v_book, v_ch1, v_r3, 2, 'b1', 'q1', '{"choice":"C"}'::jsonb, true, true, now() - interval '10 minutes', null);
  assert (select count(*) from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b1' and item_id = 'q1') = 2, 'exercise_version 1 and 2 stored as separate rows';

  -- Late r1 (exercise_version = 1) event at t = -5m updates ONLY v1, NEVER touches v2!
  perform public.fc_ebooks_upsert_answer(v_book, v_ch1, v_r1, 1, 'b1', 'q1', '{"choice":"A-LATE"}'::jsonb, true, false, now() - interval '5 minutes', null);
  assert (select answer_json ->> 'choice' from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b1' and item_id = 'q1' and exercise_version = 1) = 'A-LATE', 'v1 updated by newer v1 event';
  assert (select answer_json ->> 'choice' from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b1' and item_id = 'q1' and exercise_version = 2) = 'C', 'r1 v1 event NEVER overwrites r3 v2 answer';
end $$;

-- ============================================================================
-- 6. EB12 Media Guard & Usage / Context Entity Introspection
-- ============================================================================
-- Now:
--   a1 = published cover on series + book -> PROTECTED
--   a3 = media in historical r1 (which learner A answered!) -> PROTECTED
--   a4 = media in currently published r3 -> PROTECTED
--   a5 = published audio attached to u1-listen-1 -> PROTECTED

select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  assert (select count(*) from public.fc_media_get_asset_usages('10000000-0000-4000-8000-0000000000a1') where module = 'ebooks') = 2, 'a1 used as series cover + book cover';
  assert (select count(*) from public.fc_media_get_asset_usages('10000000-0000-4000-8000-0000000000a3') where module = 'ebooks' and usage_state = 'historical') = 1, 'a3 tracked as historical revision usage';
  assert (select count(*) from public.fc_media_get_asset_usages('10000000-0000-4000-8000-0000000000a4') where module = 'ebooks' and usage_state = 'published') = 1, 'a4 tracked as published revision usage';
  assert (select count(*) from public.fc_media_get_asset_usages('10000000-0000-4000-8000-0000000000a5') where module = 'ebooks' and role = 'ebook_audio_track' and usage_state = 'published') = 1, 'a5 tracked as published audio track usage';
  assert (select count(*) from public.fc_media_list_context_entities('ebooks')) >= 2, 'ebook and ebook_chapter listed in context entities';
end $$;

-- Service-role unpublish & direct UPDATE/DELETE blocked by EB12 guard (23514)
reset role;
set local role service_role;
select t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-0000000000a1')$q$, '23514');
select t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-0000000000a3')$q$, '23514');
select t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-0000000000a4')$q$, '23514');
select t.expect_error($q$select * from public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-0000000000a5')$q$, '23514');
reset role;

-- Direct table UPDATE / DELETE also blocked by BEFORE trigger media_assets_ebook_guard (23514)
select t.expect_error($q$update public.media_assets set status = 'draft' where id = '10000000-0000-4000-8000-0000000000a3'$q$, '23514');
select t.expect_error($q$delete from public.media_assets where id = '10000000-0000-4000-8000-0000000000a4'$q$, '23514');
select t.expect_error($q$delete from public.media_assets where id = '10000000-0000-4000-8000-0000000000a5'$q$, '23514');

-- Detaching audio track a5 -> status returns to pending -> unpublishing a5 NOW SUCCEEDS!
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_attach_audio_track_media((select id from t.ids where name = 'book'), 'u1-listen-1', null, null);
do $$ begin
  assert (select status from public.ebook_audio_tracks where ebook_id = (select id from t.ids where name = 'book') and track_key = 'u1-listen-1') = 'pending',
    'detaching audio returns track to pending';
end $$;
reset role;
set local role service_role;
do $$ begin
  perform public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-0000000000a5');
  assert (select status::text from public.media_assets where id = '10000000-0000-4000-8000-0000000000a5') = 'draft',
    'detached audio asset can now be unpublished';
end $$;
reset role;

-- Archiving parent series cascades is_visible = false down to books, chapters, and translation languages!
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_upsert_series(
  (select id from t.ids where name = 'series'), 'korean-gen', 'Korean General', 'Beginner series',
  910::smallint, '10000000-0000-4000-8000-0000000000a1', 'archived', 1
);
do $$ begin
  assert not (select is_visible from public.ebooks where id = (select id from t.ids where name = 'book')), 'archiving series hides book';
  assert not (select is_visible from public.ebook_chapters where id = (select id from t.ids where name = 'ch1')), 'archiving series hides chapter';
  assert not (select is_visible from public.ebook_translation_languages where ebook_id = (select id from t.ids where name = 'book') and language_id = 911), 'archiving series hides translation language';
end $$;

-- ============================================================================
-- 7. Security Round 1 Regression Checks (Fix 1 & Fix 2)
-- ============================================================================
-- Restore series to published so we can test Fix 1 (reparenting + re-publish media check) and Fix 2 (paid/class/draft/archived isolation).
select public.fc_ebooks_upsert_series(
  (select id from t.ids where name = 'series'), 'korean-gen', 'Korean General', 'Beginner series',
  910::smallint, '10000000-0000-4000-8000-0000000000a1', 'published', 1
);

-- Create paid, class_assigned, and never-published draft books + chapters/revisions.
insert into t.ids values
  ('book_paid', public.fc_ebooks_upsert_book(
    null, (select id from t.ids where name = 'series'), 'korean-paid', 'Paid Book', '2A',
    'korean-general/book-2', 'crafted', 910::smallint, '10000000-0000-4000-8000-0000000000a1', 'paid', 'draft'
  )),
  ('book_class', public.fc_ebooks_upsert_book(
    null, (select id from t.ids where name = 'series'), 'korean-class', 'Class Book', '2B',
    'korean-general/book-2', 'crafted', 910::smallint, '10000000-0000-4000-8000-0000000000a1', 'class_assigned', 'draft'
  )),
  ('book_draft', public.fc_ebooks_upsert_book(
    null, (select id from t.ids where name = 'series'), 'korean-draft', 'Draft Book', '2C',
    'korean-general/book-2', 'crafted', 910::smallint, null, 'public_authenticated', 'draft'
  ));

-- Fix 1a: Reparenting an existing chapter (ch1) to another ebook (book_paid) MUST fail with 22023.
select t.expect_error(format($q$select public.fc_ebooks_upsert_chapter(%L, %L, 9, 'Moved Ch1', '1-5', 'archived')$q$,
  (select id from t.ids where name = 'ch1'), (select id from t.ids where name = 'book_paid')), '22023');

-- Create chapter ch_arch under book (public_authenticated) with published media a7, publish it, then archive it.
insert into t.ids values (
  'ch_arch',
  public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book'), 2, 'Unit 2: Archived', '25-36', 'draft')
);
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch_arch'), 1, '1.0.0',
  '{"blocks":[{"id":"b1","type":"exercise","exerciseVersion":1}]}'::jsonb,
  '{}'::jsonb, array['10000000-0000-4000-8000-0000000000a7']::uuid[], 'hash-arch-1'
);
insert into t.ids values (
  'rev_arch',
  public.fc_ebooks_publish_chapter_revision((select id from t.ids where name = 'ch_arch'), null, 'hash-arch-1', 'idem-arch-1', '[]'::jsonb)
);
select public.fc_ebooks_upsert_chapter((select id from t.ids where name = 'ch_arch'), (select id from t.ids where name = 'book'), 2, 'Unit 2: Archived', '25-36', 'archived');

-- Also publish chapters on paid, class_assigned, and draft books so revisions exist for negative learner checks.
insert into t.ids values
  ('ch_paid', public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book_paid'), 1, 'Paid Ch1', '1-10', 'draft')),
  ('ch_class', public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book_class'), 1, 'Class Ch1', '1-10', 'draft')),
  ('ch_draft', public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book_draft'), 1, 'Draft Ch1', '1-10', 'draft'));
select public.fc_ebooks_save_chapter_draft((select id from t.ids where name = 'ch_paid'), 1, '1.0.0', '{"blocks":[]}'::jsonb, '{}'::jsonb, '{}'::uuid[], 'h-paid');
select public.fc_ebooks_save_chapter_draft((select id from t.ids where name = 'ch_class'), 1, '1.0.0', '{"blocks":[]}'::jsonb, '{}'::jsonb, '{}'::uuid[], 'h-class');
select public.fc_ebooks_save_chapter_draft((select id from t.ids where name = 'ch_draft'), 1, '1.0.0', '{"blocks":[]}'::jsonb, '{}'::jsonb, '{}'::uuid[], 'h-draft');
insert into t.ids values
  ('rev_paid', public.fc_ebooks_publish_chapter_revision((select id from t.ids where name = 'ch_paid'), null, 'h-paid', 'idem-paid', '[]'::jsonb)),
  ('rev_class', public.fc_ebooks_publish_chapter_revision((select id from t.ids where name = 'ch_class'), null, 'h-class', 'idem-class', '[]'::jsonb)),
  ('rev_draft', public.fc_ebooks_publish_chapter_revision((select id from t.ids where name = 'ch_draft'), null, 'h-draft', 'idem-draft', '[]'::jsonb));
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book_paid'), 911::smallint, 'published', 1);
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book_class'), 911::smallint, 'published', 1);
select public.fc_ebooks_publish_book((select id from t.ids where name = 'book_paid'));
select public.fc_ebooks_publish_book((select id from t.ids where name = 'book_class'));

-- Fix 2: Learner B gets 42501 on paid, class_assigned, never-published draft ebooks, AND archived chapter (EB12 lock-poisoning guard)
-- across ALL 4 learner RPCs and direct table INSERTs!
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$
declare
  v_book_paid uuid := (select id from t.ids where name = 'book_paid');
  v_book_class uuid := (select id from t.ids where name = 'book_class');
  v_book_draft uuid := (select id from t.ids where name = 'book_draft');
  v_book uuid := (select id from t.ids where name = 'book');
  v_ch_paid uuid := (select id from t.ids where name = 'ch_paid');
  v_ch_class uuid := (select id from t.ids where name = 'ch_class');
  v_ch_draft uuid := (select id from t.ids where name = 'ch_draft');
  v_ch_arch uuid := (select id from t.ids where name = 'ch_arch');
  v_rev_paid uuid := (select id from t.ids where name = 'rev_paid');
  v_rev_class uuid := (select id from t.ids where name = 'rev_class');
  v_rev_draft uuid := (select id from t.ids where name = 'rev_draft');
  v_rev_arch uuid := (select id from t.ids where name = 'rev_arch');
begin
  -- Paid book blocked across all 4 learner RPCs + direct user_ebook_answers INSERT
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_library(%L, now(), null)$q$, v_book_paid), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_book_progress(%L, %L, 'p1', 'b1', now())$q$, v_book_paid, v_ch_paid), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_chapter_progress(%L, %L, %L, 'p1', 'b1', 0, 0, 10::smallint, now())$q$, v_book_paid, v_ch_paid, v_rev_paid), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_answer(%L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb, false, null, now(), null)$q$, v_book_paid, v_ch_paid, v_rev_paid), '42501');
  perform t.expect_error(format($q$insert into public.user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json) values ('paid-direct', '00000000-0000-4000-8000-0000000000e3', %L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb)$q$, v_book_paid, v_ch_paid, v_rev_paid), '42501');

  -- Class-assigned book blocked across all 4 learner RPCs + direct INSERT
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_library(%L, now(), null)$q$, v_book_class), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_book_progress(%L, %L, 'p1', 'b1', now())$q$, v_book_class, v_ch_class), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_chapter_progress(%L, %L, %L, 'p1', 'b1', 0, 0, 10::smallint, now())$q$, v_book_class, v_ch_class, v_rev_class), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_answer(%L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb, false, null, now(), null)$q$, v_book_class, v_ch_class, v_rev_class), '42501');
  perform t.expect_error(format($q$insert into public.user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json) values ('class-direct', '00000000-0000-4000-8000-0000000000e3', %L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb)$q$, v_book_class, v_ch_class, v_rev_class), '42501');

  -- Never-published draft book blocked across all 4 learner RPCs + direct INSERT
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_library(%L, now(), null)$q$, v_book_draft), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_book_progress(%L, %L, 'p1', 'b1', now())$q$, v_book_draft, v_ch_draft), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_chapter_progress(%L, %L, %L, 'p1', 'b1', 0, 0, 10::smallint, now())$q$, v_book_draft, v_ch_draft, v_rev_draft), '42501');
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_answer(%L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb, false, null, now(), null)$q$, v_book_draft, v_ch_draft, v_rev_draft), '42501');
  perform t.expect_error(format($q$insert into public.user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json) values ('draft-direct', '00000000-0000-4000-8000-0000000000e3', %L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb)$q$, v_book_draft, v_ch_draft, v_rev_draft), '42501');

  -- Archived chapter EB12 lock-poisoning attempt by learner with NO prior answer blocked (both RPC & direct INSERT)!
  perform t.expect_error(format($q$select public.fc_ebooks_upsert_answer(%L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb, false, null, now(), null)$q$, v_book, v_ch_arch, v_rev_arch), '42501');
  perform t.expect_error(format($q$insert into public.user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json) values ('arch-poison', '00000000-0000-4000-8000-0000000000e3', %L, %L, %L, 1, 'b1', 'q1', '{}'::jsonb)$q$, v_book, v_ch_arch, v_rev_arch), '42501');
end $$;

-- Fix 1b: Because ch_arch is archived and un-answered, unpublishing a7 succeeds; re-publishing ch_arch via fc_ebooks_upsert_chapter MUST fail with 23514!
reset role;
set local role service_role;
do $$ begin
  perform public.fc_media_unpublish_asset('00000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-0000000000a7');
  assert (select status::text from public.media_assets where id = '10000000-0000-4000-8000-0000000000a7') = 'draft',
    'media of archived un-answered chapter can be unpublished';
end $$;
reset role;

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_error(format($q$select public.fc_ebooks_upsert_chapter(%L, %L, 2, 'Unit 2: Archived', '25-36', 'published')$q$,
  (select id from t.ids where name = 'ch_arch'), (select id from t.ids where name = 'book')), '23514');

-- ============================================================================
-- 8. Freeze v1 remediation: shared track keys, document media listing, answer tie-break
-- ============================================================================
-- A second chapter that declares a track key owned by ch1 makes it shared (chapter_id null) instead of taking it over.
insert into t.ids values (
  'ch2',
  public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book'), 3, 'Unit 3: Shared audio', '37-48', 'draft')
);
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch2'), 1, '1',
  '{"blocks":[]}'::jsonb, '{}'::jsonb, '{}'::uuid[], 'hash-ch2-1'
);
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
  v_ch1 uuid := (select id from t.ids where name = 'ch1');
  v_ch2 uuid := (select id from t.ids where name = 'ch2');
begin
  assert (select chapter_id from public.ebook_audio_tracks where ebook_id = v_book and track_key = 'u1-listen-1') = v_ch1, 'ch1 owns its track before ch2 publishes';
  perform public.fc_ebooks_publish_chapter_revision(
    v_ch2, null, 'hash-ch2-1', 'idem-ch2-1',
    '[{"track_key":"u1-listen-1","label":""},{"track_key":"u3-only","label":"Track 3"}]'::jsonb
  );
  assert (select chapter_id from public.ebook_audio_tracks where ebook_id = v_book and track_key = 'u1-listen-1') is null, 'a key declared by two chapters becomes shared, not moved to ch2';
  assert (select chapter_id from public.ebook_audio_tracks where ebook_id = v_book and track_key = 'u3-only') = v_ch2, 'a key only ch2 declares belongs to ch2';

  perform public.fc_ebooks_upsert_audio_track_slot(v_book, v_ch2, 'u1-listen-1', 'Track 01');
  assert (select chapter_id from public.ebook_audio_tracks where ebook_id = v_book and track_key = 'u1-listen-1') is null, 'a shared key stays shared when one chapter declares it again';
  perform public.fc_ebooks_upsert_audio_track_slot(v_book, null, 'u3-only', 'Track 3');
  assert (select chapter_id from public.ebook_audio_tracks where ebook_id = v_book and track_key = 'u3-only') = v_ch2, 'a book-level declaration keeps the owning chapter';
  perform public.fc_ebooks_upsert_audio_track_slot(v_book, v_ch1, 'u3-only', 'Track 3');
  assert (select chapter_id from public.ebook_audio_tracks where ebook_id = v_book and track_key = 'u3-only') is null, 'the slot RPC cannot move a key to another chapter either';
end $$;

-- EB12: every asset the document references (outside custom blocks) must be listed in media_asset_ids.
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch2'), 1, '1',
  '{"pages":[{"pageId":"p1","blocks":[{"blockId":"b1","kind":"illustration","payload":{"assetId":"10000000-0000-4000-8000-0000000000a4"}},{"blockId":"b2","kind":"dialogue","payload":{"speakers":[{"avatarAssetId":"10000000-0000-4000-8000-0000000000a3"}]}}]}]}'::jsonb,
  '{}'::jsonb, array['10000000-0000-4000-8000-0000000000a4']::uuid[], 'hash-ch2-unlisted'
);
select t.expect_error(format($q$select public.fc_ebooks_publish_chapter_revision(%L, %L, 'hash-ch2-unlisted', 'idem-ch2-unlisted', '[]'::jsonb)$q$,
  (select id from t.ids where name = 'ch2'), (select published_revision_id from public.ebook_chapters where id = (select id from t.ids where name = 'ch2'))), '23514');
-- An asset listed only inside an assetIds array (exercise-choice option pictures) must be listed too.
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch2'), 1, '1',
  '{"pages":[{"pageId":"p1","blocks":[{"blockId":"b1","kind":"exercise-choice","payload":{"items":[{"itemId":"i1","options":[{"optionId":"o1","label":"1","assetIds":["10000000-0000-4000-8000-0000000000a4","10000000-0000-4000-8000-0000000000a3"]},{"optionId":"o2","label":"2"}],"correctOptionIds":["o1"]}]}}]}]}'::jsonb,
  '{}'::jsonb, array['10000000-0000-4000-8000-0000000000a4']::uuid[], 'hash-ch2-unlisted-bundle'
);
select t.expect_error(format($q$select public.fc_ebooks_publish_chapter_revision(%L, %L, 'hash-ch2-unlisted-bundle', 'idem-ch2-unlisted-bundle', '[]'::jsonb)$q$,
  (select id from t.ids where name = 'ch2'), (select published_revision_id from public.ebook_chapters where id = (select id from t.ids where name = 'ch2'))), '23514');
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch2'), 1, '1',
  '{"pages":[{"pageId":"p1","blocks":[{"blockId":"b1","kind":"illustration","payload":{"assetId":"10000000-0000-4000-8000-0000000000a4"}},{"blockId":"b2","kind":"dialogue","payload":{"speakers":[{"avatarAssetId":"10000000-0000-4000-8000-0000000000a3"}]}},{"blockId":"b3","kind":"custom","payload":{"data":{"assetId":"not-a-listed-asset"}}}]}]}'::jsonb,
  '{}'::jsonb, array['10000000-0000-4000-8000-0000000000a3', '10000000-0000-4000-8000-0000000000a4']::uuid[], 'hash-ch2-listed'
);
do $$
declare
  v_ch2 uuid := (select id from t.ids where name = 'ch2');
  v_rev uuid;
begin
  v_rev := public.fc_ebooks_publish_chapter_revision(
    v_ch2, (select published_revision_id from public.ebook_chapters where id = v_ch2), 'hash-ch2-listed', 'idem-ch2-listed', '[]'::jsonb
  );
  assert (select published_revision_id from public.ebook_chapters where id = v_ch2) = v_rev, 'a document whose assets are all listed publishes';
end $$;

-- Answers: compared at millisecond precision, then tombstone first, then revision_id, then client_event_id, so the result does not
-- depend on the order the events arrive; a tombstone keeps revision_id and answer_json.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
  v_ch1 uuid := (select id from t.ids where name = 'ch1');
  v_r2 uuid := (select id from t.ids where name = 'r2');
  v_r3 uuid := (select id from t.ids where name = 'r3');
  v_base timestamptz := date_trunc('milliseconds', now() - interval '1 hour');
  v_row public.user_ebook_answers;
begin
  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b9', 'q9', '{"kind":"text","value":"first"}'::jsonb, false, null, v_base + interval '0.4 milliseconds', null, 'ev-9-b');
  select * into v_row from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b9' and item_id = 'q9';
  assert v_row.client_event_at = v_base, 'client_event_at is stored at millisecond precision';
  assert v_row.client_event_id = 'ev-9-b', 'the row keeps the event id that wrote it';

  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b9', 'q9', '{"kind":"text","value":"same-ms-a"}'::jsonb, false, null, v_base + interval '0.2 milliseconds', null, 'ev-9-a') ->> 'status' = 'conflict',
    'a live event in the same millisecond with a smaller event id loses';
  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b9', 'q9', '{"kind":"text","value":"same-ms-c"}'::jsonb, false, null, v_base + interval '0.3 milliseconds', null, 'ev-9-c');
  assert (select answer_json ->> 'value' from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b9' and item_id = 'q9') = 'same-ms-c', 'a live event in the same millisecond with a larger event id wins';

  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b10', 'q10', '{"kind":"text","value":"same-ms-c"}'::jsonb, false, null, v_base, null, 'ev-10-c');
  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b10', 'q10', '{"kind":"text","value":"same-ms-a"}'::jsonb, false, null, v_base, null, 'ev-10-a');
  assert (select answer_json ->> 'value' from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b10' and item_id = 'q10') = 'same-ms-c', 'the same two events in the other order give the same answer';

  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r2, 2, 'b9', 'q9', '{}'::jsonb, false, null, v_base + interval '0.9 milliseconds', v_base + interval '0.9 milliseconds', 'ev-9-0');
  select * into v_row from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b9' and item_id = 'q9';
  assert v_row.deleted_at is not null, 'a tombstone in the same millisecond wins the tie';
  assert v_row.revision_id = v_r3, 'a tombstone keeps the stored revision_id';
  assert v_row.answer_json ->> 'value' = 'same-ms-c', 'a tombstone keeps the stored answer_json';

  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b9', 'q9', '{"kind":"text","value":"late-same-ms"}'::jsonb, false, null, v_base + interval '0.5 milliseconds', null, 'ev-9-z');
  assert (select deleted_at is not null from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b9' and item_id = 'q9'), 'a live event in the tombstone millisecond does not resurrect the answer';

  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b9', 'q9', '{"kind":"text","value":"next-ms"}'::jsonb, false, null, v_base + interval '1 millisecond', null, 'ev-9-n');
  select * into v_row from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b9' and item_id = 'q9';
  assert v_row.deleted_at is null and v_row.answer_json ->> 'value' = 'next-ms', 'a live event one millisecond later wins';
end $$;

-- The server says whether it took an event, kept a newer one, or had already recorded it; a tombstone carries deleted_at = client_event_at.
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
  v_ch1 uuid := (select id from t.ids where name = 'ch1');
  v_r3 uuid := (select id from t.ids where name = 'r3');
  v_base timestamptz := date_trunc('milliseconds', now() - interval '50 minutes');
  v_row public.user_ebook_answers;
begin
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b8', 'q8', '{"kind":"text","value":"new"}'::jsonb, false, null, v_base + interval '2 seconds', null, 'ev-8-new') ->> 'status' = 'accepted',
    'a newer event is accepted';
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b8', 'q8', '{"kind":"text","value":"old"}'::jsonb, false, null, v_base + interval '1 second', null, 'ev-8-old') ->> 'status' = 'conflict',
    'an older event is reported as a conflict';
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b8', 'q8', '{"kind":"text","value":"new"}'::jsonb, false, null, v_base + interval '2 seconds', null, 'ev-8-new') ->> 'status' = 'duplicate',
    'the same event sent again is a duplicate';
  assert (select answer_json ->> 'value' from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b8' and item_id = 'q8') = 'new', 'a conflict leaves the stored answer';
  perform public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b8', 'q8', '{}'::jsonb, false, null, v_base + interval '3 seconds', v_base + interval '1 second', 'ev-8-reset');
  select * into v_row from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b8' and item_id = 'q8';
  assert v_row.deleted_at = v_row.client_event_at and v_row.client_event_at = v_base + interval '3 seconds', 'a tombstone stores deleted_at = client_event_at';
end $$;

-- A retry after a lost acknowledgement never undoes what another device did after it (Codex V4 sequences). The clock of one transaction
-- stands still, so the later server time a retry would get is written as a later client time; the event id is the same.
do $$
declare
  v_book uuid := (select id from t.ids where name = 'book');
  v_ch1 uuid := (select id from t.ids where name = 'ch1');
  v_r3 uuid := (select id from t.ids where name = 'r3');
  v_row public.user_ebook_answers;
begin
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b7', 'q7', '{"kind":"text","value":"A"}'::jsonb, false, null, now() - interval '10 seconds', null, 'ev-7-a') ->> 'status' = 'accepted',
    'sequence 1: device A answers (the acknowledgement is lost)';
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b7', 'q7', '{}'::jsonb, false, null, now() - interval '5 seconds', now() - interval '5 seconds', 'ev-7-b') ->> 'status' = 'accepted',
    'sequence 1: device B resets';
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b7', 'q7', '{"kind":"text","value":"A"}'::jsonb, false, null, now() + interval '60 seconds', null, 'ev-7-a') ->> 'status' = 'duplicate',
    'sequence 1: device A retries the same answer event and it is a duplicate';
  select * into v_row from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b7' and item_id = 'q7';
  assert v_row.deleted_at is not null and v_row.client_event_id = 'ev-7-b', 'sequence 1: the reset of device B stays';

  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b6', 'q6', '{"kind":"text","value":"A"}'::jsonb, false, null, now() - interval '20 seconds', null, 'ev-6-seed') ->> 'status' = 'accepted',
    'sequence 2: an earlier answer exists';
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b6', 'q6', '{}'::jsonb, false, null, now() - interval '10 seconds', now() - interval '10 seconds', 'ev-6-r') ->> 'status' = 'accepted',
    'sequence 2: device A resets (the acknowledgement is lost)';
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b6', 'q6', '{"kind":"text","value":"B"}'::jsonb, false, null, now() - interval '5 seconds', null, 'ev-6-b') ->> 'status' = 'accepted',
    'sequence 2: device B answers';
  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b6', 'q6', '{}'::jsonb, false, null, now() + interval '60 seconds', now() + interval '60 seconds', 'ev-6-r') ->> 'status' = 'duplicate',
    'sequence 2: device A retries the same reset event and it is a duplicate';
  select * into v_row from public.user_ebook_answers where chapter_id = v_ch1 and block_id = 'b6' and item_id = 'q6';
  assert v_row.deleted_at is null and v_row.answer_json ->> 'value' = 'B' and v_row.client_event_id = 'ev-6-b', 'sequence 2: the answer of device B stays';

  assert public.fc_ebooks_record_answer_event(v_book, v_ch1, v_r3, 2, 'b6', 'q6', '{}'::jsonb, false, null, now(), now(), 'ev-6-new-reset') ->> 'status' = 'accepted',
    'a new reset event is still taken: the receipt, not the time, stops the retry';
end $$;

-- Learners never read or write the receipts directly.
select t.expect_error($q$select * from public.user_ebook_answer_events$q$, '42501');
select t.expect_error($q$insert into public.user_ebook_answer_events (user_id, answer_id, client_event_id) values ('00000000-0000-4000-8000-0000000000e2', 'x', 'y')$q$, '42501');
reset role;
do $$ begin
  assert (select count(*) from public.user_ebook_answer_events where answer_id like '%:b6:q6:2') = 4, 'one receipt per recorded event, none for the duplicate';
end $$;
set local role authenticated;

-- ============================================================================
-- 9. Deck links sync per ebook and language; asset ids compare case-insensitively
-- ============================================================================
-- Book B shows language 912 while book A keeps 912 as a draft: A's 912 link must stay hidden.
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values (
  'book_b',
  public.fc_ebooks_upsert_book(
    null, (select id from t.ids where name = 'series'), 'korean-gen-2', 'Korean General 2', '1B',
    'korean-general/book-1', 'crafted', 910::smallint, '10000000-0000-4000-8000-0000000000a1',
    'public_authenticated', 'draft'
  )
);
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book_b'), 912::smallint, 'published', 1);
reset role;
update public.ebooks set status = 'published' where id = (select id from t.ids where name = 'book_b');
insert into public.content_sources (id, name, url, license) values ('10000000-0000-4000-8000-0000000000b9', 'Ebook decks', 'https://example.test/ebook-decks', 'self_authored');
insert into public.curated_decks (id, first_language_id, second_language_id, first_name, source_id, status, published_at) values
  ('10000000-0000-4000-8000-0000000000d1', 910, 911, 'Unit 1 (vi)', '10000000-0000-4000-8000-0000000000b9', 'published', now()),
  ('10000000-0000-4000-8000-0000000000d2', 910, 912, 'Unit 1 (en)', '10000000-0000-4000-8000-0000000000b9', 'published', now());
insert into public.ebook_deck_links (ebook_id, translation_language_id, curated_deck_id) values
  ((select id from t.ids where name = 'book'), 911, '10000000-0000-4000-8000-0000000000d1'),
  ((select id from t.ids where name = 'book'), 912, '10000000-0000-4000-8000-0000000000d2'),
  ((select id from t.ids where name = 'book_b'), 912, '10000000-0000-4000-8000-0000000000d2');
create function t.deck_link_visible(p_book text, p_language smallint) returns boolean language sql as $$
  select d.is_visible from public.ebook_deck_links d
  where d.ebook_id = (select id from t.ids where name = p_book) and d.translation_language_id = p_language
$$;
do $$ begin
  assert t.deck_link_visible('book', 911::smallint), 'a link in a language its own book shows is visible';
  assert not t.deck_link_visible('book', 912::smallint), 'a link in a language its own book hides stays hidden even when another book shows it';
  assert t.deck_link_visible('book_b', 912::smallint), 'book B link in its shown language is visible';
end $$;

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 912::smallint, 'published', 2);
do $$ begin
  assert t.deck_link_visible('book', 912::smallint), 'publishing the language on its own book shows the link';
end $$;
select public.fc_ebooks_upsert_book(
  (select id from t.ids where name = 'book'), (select id from t.ids where name = 'series'),
  'korean-gen-1', 'Korean General 1', '1A', 'korean-general/book-1', 'crafted',
  910::smallint, '10000000-0000-4000-8000-0000000000a1', 'class_assigned', 'published'
);
do $$ begin
  assert not t.deck_link_visible('book', 911::smallint) and not t.deck_link_visible('book', 912::smallint), 'a class_assigned book hides its links';
  assert t.deck_link_visible('book_b', 912::smallint), 'another book links are untouched';
end $$;
select public.fc_ebooks_upsert_book(
  (select id from t.ids where name = 'book'), (select id from t.ids where name = 'series'),
  'korean-gen-1', 'Korean General 1', '1A', 'korean-general/book-1', 'crafted',
  910::smallint, '10000000-0000-4000-8000-0000000000a1', 'public_authenticated', 'published'
);
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 912::smallint, 'draft', 2);
do $$ begin
  assert t.deck_link_visible('book', 911::smallint), 'a public book shows its links again';
  assert not t.deck_link_visible('book', 912::smallint), 'a language back in draft hides its link again';
end $$;

-- An asset id written in upper case in the document still matches its listed media id.
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch2'), 1, '1',
  '{"pages":[{"pageId":"p1","blocks":[{"blockId":"b1","kind":"illustration","payload":{"assetId":"10000000-0000-4000-8000-0000000000A4"}}]}]}'::jsonb,
  '{}'::jsonb, array['10000000-0000-4000-8000-0000000000a4']::uuid[], 'hash-ch2-upper'
);
do $$
declare
  v_ch2 uuid := (select id from t.ids where name = 'ch2');
  v_rev uuid;
begin
  v_rev := public.fc_ebooks_publish_chapter_revision(
    v_ch2, (select published_revision_id from public.ebook_chapters where id = v_ch2), 'hash-ch2-upper', 'idem-ch2-upper', '[]'::jsonb
  );
  assert (select published_revision_id from public.ebook_chapters where id = v_ch2) = v_rev, 'an upper-case asset id that is listed publishes';
end $$;

-- Translation exercises (Book 3): the source passage lives in the translation rows of its source language, which learners
-- only receive while the ebook publishes that language.
reset role;
create function t.refusal_hint(p_sql text) returns text language plpgsql as $f$
declare
  v_hint text;
begin
  begin
    execute p_sql;
  exception when check_violation then
    get stacked diagnostics v_hint = pg_exception_hint;
    return v_hint;
  end;
  return 'no refusal';
end;
$f$;
create function t.translate_doc(p_block text, p_language text) returns jsonb language sql as $f$
  select jsonb_build_object('pages', jsonb_build_array(jsonb_build_object('pageId', 'p1', 'blocks', jsonb_build_array(
    jsonb_build_object('blockId', p_block, 'kind', 'exercise-write', 'payload', jsonb_build_object(
      'surface', 'translation',
      'items', jsonb_build_array(jsonb_build_object('itemId', 'w1', 'translationSource', jsonb_build_object('languageCode', p_language)))
    ))
  ))))
$f$;
grant execute on function t.refusal_hint(text), t.translate_doc(text, text) to authenticated;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');

insert into t.ids values (
  'ch_translate',
  public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book'), 9, 'Unit 9: Translation', '90-99', 'draft')
);
insert into t.ids values (
  'ch_translate_b',
  public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book'), 10, 'Unit 10: Translation', '100-109', 'draft')
);
insert into t.ids values (
  'ch_translate_draft',
  public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book'), 11, 'Unit 11: Translation', '110-119', 'draft')
);

-- Publishing needs the source passage in its source language (by code or by language id).
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch_translate'), 1, '1', t.translate_doc('bw', 'vi-ebk'),
  jsonb_build_object('vi-ebk', jsonb_build_object('translationSource:bw:w1', ' ' || chr(10) || chr(9) || chr(160) || chr(12288) || chr(65279))),
  array[]::uuid[], 'hash-ch-translate-empty'
);
do $$ begin
  assert t.refusal_hint(format($q$select public.fc_ebooks_publish_chapter_revision(%L, null, 'hash-ch-translate-empty', 'idem-ch-translate-empty', '[]'::jsonb)$q$,
    (select id from t.ids where name = 'ch_translate'))) = 'translation_source_missing', 'a passage of only whitespace (as the Studio trims it) cannot be published';
end $$;
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch_translate'), 1, '1', t.translate_doc('bw', 'vi-ebk'),
  '{"911":{"translationSource:bw:w1":"Toi la sinh vien."}}'::jsonb, array[]::uuid[], 'hash-ch-translate'
);
select public.fc_ebooks_publish_chapter_revision(
  (select id from t.ids where name = 'ch_translate'), null, 'hash-ch-translate', 'idem-ch-translate', '[]'::jsonb
);

-- Publishing needs the source language to be a published translation language of the ebook (912 is draft here).
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch_translate_b'), 1, '1', t.translate_doc('bw10', 'en-ebk'),
  '{"en-ebk":{"translationSource:bw10:w1":"I am a student."}}'::jsonb, array[]::uuid[], 'hash-ch-translate-en'
);
do $$ begin
  assert t.refusal_hint(format($q$select public.fc_ebooks_publish_chapter_revision(%L, null, 'hash-ch-translate-en', 'idem-ch-translate-en', '[]'::jsonb)$q$,
    (select id from t.ids where name = 'ch_translate_b'))) = 'translation_source_language', 'a source language the ebook does not publish cannot be published';
end $$;

-- A language that a published chapter uses as a translation source cannot leave published; reordering it still works.
do $$ begin
  assert t.refusal_hint(format($q$select public.fc_ebooks_set_translation_language(%L, 911::smallint, 'draft', 1)$q$,
    (select id from t.ids where name = 'book'))) = 'translation_source_language', 'the refusal carries the hint the Studio reads';
  assert t.refusal_hint(format($q$select public.fc_ebooks_set_translation_language(%L, 911::smallint, 'archived', 1)$q$,
    (select id from t.ids where name = 'book'))) = 'translation_source_language', 'archiving the source language is refused too';
end $$;
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 911::smallint, 'published', 3);
do $$ begin
  assert (select status from public.ebook_translation_languages
    where ebook_id = (select id from t.ids where name = 'book') and language_id = 911) = 'published',
    'the source language stays published';
  assert (select position from public.ebook_translation_languages
    where ebook_id = (select id from t.ids where name = 'book') and language_id = 911) = 3,
    'a source language can still be reordered';
end $$;

-- A custom block is not read for translation sources, as for media.
insert into t.ids values (
  'ch_custom_source',
  public.fc_ebooks_upsert_chapter(null, (select id from t.ids where name = 'book'), 12, 'Unit 12: Custom', '120-129', 'draft')
);
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch_custom_source'), 1, '1',
  '{"pages":[{"pageId":"p1","blocks":[{"blockId":"bc","kind":"custom","payload":{"data":{"items":[{"itemId":"x","translationSource":{"languageCode":"en-ebk"}}]}}}]}]}'::jsonb,
  '{}'::jsonb, array[]::uuid[], 'hash-ch-custom-source'
);
select public.fc_ebooks_publish_chapter_revision(
  (select id from t.ids where name = 'ch_custom_source'), null, 'hash-ch-custom-source', 'idem-ch-custom-source', '[]'::jsonb
);

-- A chapter set back to draft does not hold its source language; publishing it again re-checks the language.
select public.fc_ebooks_upsert_chapter(
  (select id from t.ids where name = 'ch_translate'), (select id from t.ids where name = 'book'), 9, 'Unit 9: Translation', '90-99', 'draft'
);
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 911::smallint, 'draft', 3);
do $$ begin
  assert t.refusal_hint(format($q$select public.fc_ebooks_upsert_chapter(%L, %L, 9, 'Unit 9: Translation', '90-99', 'published')$q$,
    (select id from t.ids where name = 'ch_translate'), (select id from t.ids where name = 'book'))) = 'translation_source_language',
    'publishing a chapter again re-checks its source language';
end $$;
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 911::smallint, 'published', 3);
select public.fc_ebooks_upsert_chapter(
  (select id from t.ids where name = 'ch_translate'), (select id from t.ids where name = 'book'), 9, 'Unit 9: Translation', '90-99', 'published'
);

-- A chapter that only has a draft using a language does not hold that language.
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 912::smallint, 'published', 2);
select public.fc_ebooks_save_chapter_draft(
  (select id from t.ids where name = 'ch_translate_draft'), 1, '1', t.translate_doc('bw11', 'en-ebk'),
  '{"en-ebk":{"translationSource:bw11:w1":"I am a student."}}'::jsonb, array[]::uuid[], 'hash-ch-translate-draft'
);
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 912::smallint, 'archived', 2);
do $$ begin
  assert (select status from public.ebook_translation_languages
    where ebook_id = (select id from t.ids where name = 'book') and language_id = 912) = 'archived',
    'neither a draft-only chapter nor a published custom block naming the language holds it';
end $$;

-- A deleted chapter does not hold the language, and restoring it as published re-checks the source language.
reset role;
update public.ebook_chapters set deleted_at = now() where id = (select id from t.ids where name = 'ch_translate');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 911::smallint, 'draft', 3);
do $$ begin
  assert t.refusal_hint(format($q$select public.fc_ebooks_upsert_chapter(%L, %L, 9, 'Unit 9: Translation', '90-99', 'published')$q$,
    (select id from t.ids where name = 'ch_translate'), (select id from t.ids where name = 'book'))) = 'translation_source_language',
    'restoring a chapter as published re-checks its source language';
end $$;
select public.fc_ebooks_set_translation_language((select id from t.ids where name = 'book'), 911::smallint, 'published', 3);
select public.fc_ebooks_upsert_chapter(
  (select id from t.ids where name = 'ch_translate'), (select id from t.ids where name = 'book'), 9, 'Unit 9: Translation', '90-99', 'published'
);
do $$ begin
  assert (select status from public.ebook_chapters where id = (select id from t.ids where name = 'ch_translate')) = 'published'
    and (select deleted_at from public.ebook_chapters where id = (select id from t.ids where name = 'ch_translate')) is null,
    'a chapter whose source language is published again can be restored';
end $$;

rollback;
select 'ebooks-rls-and-publish: ok' as result;
