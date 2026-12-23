-- Resetting one chapter: the read mark and the place go, and uploads made before the reset cannot bring them back
-- (docs/product/features/stories.md STY-20, AC-ST27, AC-ST28).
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
create table t.ids (name text primary key, id uuid);
grant all on t.ids to public;
create function t.id(p_name text) returns uuid language sql stable as $$ select id from t.ids where name = p_name $$;
grant execute on function t.id(text) to public;
create function t.place(p_chapter text, p_paragraph text, p_ratio double precision, p_at timestamptz) returns text language sql as $$
  select public.fc_stories_save_chapter_position(t.id(p_chapter), t.id(p_paragraph), 0, 1, p_ratio, p_at)
$$;
grant execute on function t.place(text, text, double precision, timestamptz) to public;
create function t.story(p_chapter text, p_paragraph text, p_read text[], p_at timestamptz) returns text language sql as $$
  select public.fc_stories_save_reading_position(t.id('story'), t.id(p_chapter), t.id(p_paragraph), 0, 1, 1,
    (select coalesce(jsonb_agg(t.id(r)), '[]'::jsonb) from unnest(p_read) r), p_at)
$$;
grant execute on function t.story(text, text, text[], timestamptz) to public;
create function t.is_read(p_chapter text) returns boolean language sql as $$
  select exists (select 1 from public.user_story_progress where story_id = t.id('story') and read_chapter_ids ? t.id(p_chapter)::text)
$$;
grant execute on function t.is_read(text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'other@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into t.ids values ('p1', '00000000-0000-4000-8000-0000000000b1'), ('q1', '00000000-0000-4000-8000-0000000000c1');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Read', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));
insert into t.ids values ('ch2', public.fc_stories_save_chapter(null, t.id('story'), 'Two'));
select public.fc_stories_save_chapter_content(t.id('ch1'), jsonb_build_array(jsonb_build_object('id', t.id('p1'), 'kind', 'text', 'text', 'One.')));
select public.fc_stories_save_chapter_content(t.id('ch2'), jsonb_build_array(jsonb_build_object('id', t.id('q1'), 'kind', 'text', 'text', 'Next.')));
select public.fc_stories_set_chapter_status(t.id(c), 'published') from (values ('ch1'), ('ch2')) v(c);
select public.fc_stories_set_story_status(t.id('story'), 'published');

-- Another learner read both chapters; nothing below may touch that.
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.place('ch1', 'p1', 1, now() - interval '5 hours');
select t.story('ch1', 'p1', array['ch1', 'ch2'], now() - interval '5 hours');

-- 1. A reset forgets the read mark and the place of that chapter only (AC-ST27).
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  perform t.place('ch1', 'p1', 1, now() - interval '3 hours');
  perform t.place('ch2', 'q1', 1, now() - interval '2 hours');
  perform t.story('ch2', 'q1', array['ch1', 'ch2'], now() - interval '2 hours');
  assert public.fc_stories_reset_chapter_progress(t.id('ch1'), now() - interval '1 hour') = 'reset', 'the reset is accepted';
  assert not t.is_read('ch1'), 'chapter 1 is no longer read';
  assert t.is_read('ch2'), 'chapter 2 stays read';
  assert (select paragraph_id is null and paragraph_position is null and char_offset = 0 and ratio = 0
            from public.user_chapter_progress where chapter_id = t.id('ch1')), 'chapter 1 has no place';
  assert (select paragraph_id = t.id('q1') from public.user_chapter_progress where chapter_id = t.id('ch2')), 'chapter 2 keeps its place';
  assert (select chapter_id = t.id('ch2') and paragraph_id = t.id('q1') and ratio = 1 from public.user_story_progress), 'the story position stays in chapter 2';
end $$;

-- 2. An upload made before the reset cannot bring the mark or the place back, whatever else it saves (AC-ST28).
do $$ begin
  assert t.place('ch1', 'p1', 1, now() - interval '90 minutes') = 'stale', 'an older place is stale';
  perform t.story('ch2', 'q1', array['ch1', 'ch2'], now() - interval '30 minutes');
  assert not t.is_read('ch1'), 'a list that still names chapter 1 does not mark it read';
end $$;

-- 3. Reading it again to the end after the reset marks it read again.
do $$ begin
  assert t.place('ch1', 'p1', 1, now() - interval '20 minutes') = 'saved', 'a newer place is saved';
  perform t.story('ch1', 'p1', array['ch1', 'ch2'], now() - interval '20 minutes');
  assert t.is_read('ch1'), 'chapter 1 is read again';
end $$;

-- 4. Resetting the chapter the story stopped in puts the story at its start; the same reset twice changes nothing.
do $$ begin
  perform public.fc_stories_reset_chapter_progress(t.id('ch1'), now() - interval '10 minutes');
  perform public.fc_stories_reset_chapter_progress(t.id('ch1'), now() - interval '10 minutes');
  assert not t.is_read('ch1'), 'chapter 1 is not read';
  assert (select chapter_id = t.id('ch1') and paragraph_id is null and ratio = 0 from public.user_story_progress), 'the story is at the start of chapter 1';
end $$;

-- 5. A place read after the reset stays when the reset arrives late.
do $$ begin
  perform t.place('ch1', 'p1', 0.4, now() - interval '1 minute');
  perform t.story('ch1', 'p1', array['ch2'], now() - interval '1 minute');
  perform public.fc_stories_reset_chapter_progress(t.id('ch1'), now() - interval '5 minutes');
  assert (select paragraph_id = t.id('p1') and ratio = 0.4 from public.user_chapter_progress where chapter_id = t.id('ch1')), 'the newer place stays';
  assert (select paragraph_id = t.id('p1') from public.user_story_progress), 'the newer story position stays';
end $$;

-- 6. An unknown chapter and a visitor are refused.
do $$ begin
  perform t.expect_error(format('select public.fc_stories_reset_chapter_progress(%L, now())', gen_random_uuid()), '22023');
  perform t.as_user('');
  perform t.expect_error(format('select public.fc_stories_reset_chapter_progress(%L, now())', t.id('ch1')), '42501');
end $$;

-- 7. The other learner's progress is untouched.
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin
  assert t.is_read('ch1') and t.is_read('ch2'), 'the other learner still has both read';
  assert (select paragraph_id = t.id('p1') from public.user_chapter_progress), 'the other learner keeps the place';
end $$;

rollback;
