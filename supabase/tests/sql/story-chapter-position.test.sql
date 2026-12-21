-- Reading place of each chapter, merged on the server (WBS 28.8; docs/product/features/stories.md STY-12, STY-17, AC-ST24, AC-ST11; plan RP7).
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
create function t.save(p_chapter text, p_paragraph text, p_offset integer, p_position integer, p_ratio double precision, p_at timestamptz)
returns text language sql as $$
  select public.fc_stories_save_chapter_position(t.id(p_chapter), t.id(p_paragraph), p_offset, p_position, p_ratio, p_at)
$$;
grant execute on function t.save(text, text, integer, integer, double precision, timestamptz) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'other@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into t.ids values
  ('p1', '00000000-0000-4000-8000-0000000000b1'), ('p2', '00000000-0000-4000-8000-0000000000b2'),
  ('p3', '00000000-0000-4000-8000-0000000000b3'), ('q1', '00000000-0000-4000-8000-0000000000c1');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Read', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('other', public.fc_stories_save_story(null, 'Other', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));
insert into t.ids values ('ch2', public.fc_stories_save_chapter(null, t.id('story'), 'Two'));
insert into t.ids values ('elsewhere', public.fc_stories_save_chapter(null, t.id('other'), 'Elsewhere'));
select public.fc_stories_save_chapter_content(t.id('ch1'), jsonb_build_array(
  jsonb_build_object('id', t.id('p1'), 'kind', 'text', 'text', 'One.'),
  jsonb_build_object('id', t.id('p2'), 'kind', 'text', 'text', 'Two.'),
  jsonb_build_object('id', t.id('p3'), 'kind', 'text', 'text', 'Three.')));
select public.fc_stories_save_chapter_content(t.id('ch2'), jsonb_build_array(jsonb_build_object('id', t.id('q1'), 'kind', 'text', 'text', 'Next.')));
select public.fc_stories_save_chapter_content(t.id('elsewhere'), ('[{"id": "' || gen_random_uuid() || '", "kind": "text", "text": "Far."}]')::jsonb);
select public.fc_stories_set_chapter_status(t.id(c), 'published') from (values ('ch1'), ('ch2'), ('elsewhere')) v(c);
select public.fc_stories_set_story_status(t.id(s), 'published') from (values ('story'), ('other')) v(s);

-- 1. AC-ST24: each chapter keeps its own place; reading chapter 2 does not move chapter 1 (RP7).
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert t.save('ch1', 'p2', 17, 2, 0.7, now() - interval '1 hour') = 'saved', 'a first save is saved';
  assert t.save('ch2', 'q1', 3, 1, 0.1, now() - interval '10 minutes') = 'saved', 'another chapter is saved';
  assert (select count(*) from public.user_chapter_progress) = 2, 'one row per chapter';
  assert (select story_id = t.id('story') and paragraph_id = t.id('p2') and char_offset = 17 and paragraph_position = 2 and ratio = 0.7
            from public.user_chapter_progress where chapter_id = t.id('ch1')), 'chapter 1 keeps its place and its story';
end $$;

-- 2. STY-17: in one chapter the newest read_at wins; an older save uploaded late is stale; a time ahead of the server is clamped.
do $$ begin
  assert t.save('ch1', 'p3', 40, 3, 0.9, now() - interval '30 minutes') = 'saved', 'a newer save of chapter 1 is saved';
  assert t.save('ch1', 'p1', 0, 1, 0.0, now() - interval '50 minutes') = 'stale', 'an older save is stale';
  assert (select paragraph_id = t.id('p3') and char_offset = 40 from public.user_chapter_progress where chapter_id = t.id('ch1')), 'the newer place stays';
  assert t.save('ch2', 'q1', 5, 1, 0.2, now() + interval '1 day') = 'saved', 'a future save is saved';
  assert (select read_at <= now() from public.user_chapter_progress where chapter_id = t.id('ch2')), 'read_at is clamped to now';
  assert (select count(*) from public.user_chapter_progress) = 2, 'still one row per chapter';
end $$;

-- 3. A paragraph outside the chapter is dropped; an unknown chapter, a bad ratio or offset is refused (22023).
do $$ begin
  assert t.save('ch2', 'p1', 0, 1, 0.0, now()) = 'saved', 'saved without the stray paragraph';
  assert (select paragraph_id is null from public.user_chapter_progress where chapter_id = t.id('ch2')), 'the paragraph of another chapter is dropped';
end $$;
select t.expect_error($q$select public.fc_stories_save_chapter_position(gen_random_uuid(), null, 0, 1, 0, now())$q$, '22023');
select t.expect_error($q$select t.save('ch1', 'p1', 0, 1, 1.5, now())$q$, '22023');
select t.expect_error($q$select t.save('ch1', 'p1', -1, 1, 0.5, now())$q$, '22023');

-- 4. AC-ST11: only through the routine, and only for oneself.
select t.expect_error(format($q$insert into public.user_chapter_progress (user_id, story_id, chapter_id) values ('00000000-0000-4000-8000-0000000000e2', %L, %L)$q$, t.id('story'), t.id('ch1')), '42501');
select t.expect_error($q$update public.user_chapter_progress set ratio = 0.5$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin
  assert (select count(*) from public.user_chapter_progress) = 0, 'another learner does not see the places';
  assert t.save('ch1', 'p1', 0, 1, 0.0, now()) = 'saved', 'another learner saves their own place';
  assert (select count(*) from public.user_chapter_progress) = 1, 'and sees only it';
end $$;
select t.as_user('');
select t.expect_error($q$select t.save('ch1', 'p1', 0, 1, 0, now())$q$, '42501');

rollback;
