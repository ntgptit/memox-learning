-- Chapter likes and story counts, server side (WBS 21.11; docs/product/features/stories.md STY-20, STY-21, AC-ST05, AC-ST11 likes).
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
create function t.counts() returns text language sql security definer as $$
  select coalesce((select like_count || '/' || reader_count from public.story_stats where story_id = (select id from t.ids where name = 'story')), 'none')
$$;
grant execute on function t.counts() to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'other@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Liked', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('other', public.fc_stories_save_story(null, 'Other', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'story'), 'One'));
insert into t.ids values ('ch2', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'story'), 'Two'));
insert into t.ids values ('draft', public.fc_stories_save_chapter(null, (select id from t.ids where name = 'story'), 'Draft'));
select public.fc_stories_save_chapter_content((select id from t.ids where name = id_name), ('[{"id": "' || gen_random_uuid() || '", "kind": "text", "text": "Hi."}]')::jsonb)
  from (values ('ch1'), ('ch2')) v(id_name);
select public.fc_stories_set_chapter_status((select id from t.ids where name = 'ch1'), 'published');
select public.fc_stories_set_chapter_status((select id from t.ids where name = 'ch2'), 'published');
select public.fc_stories_set_story_status((select id from t.ids where name = 'story'), 'published');

-- 1. AC-ST05: a like made offline uploads as an upsert; the count moves by one, uploading it again changes nothing, unliking takes it back.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
insert into public.story_chapter_likes (id, user_id, story_id, chapter_id)
values ('00000000-0000-4000-8000-00000000aa01', '00000000-0000-4000-8000-0000000000e2', (select id from t.ids where name = 'other'), (select id from t.ids where name = 'ch1'));
do $$ begin
  assert t.counts() = '1/0', format('one like counts once, got %s', t.counts());
  assert (select story_id from public.story_chapter_likes) = (select id from t.ids where name = 'story'), 'the server sets the story from the chapter';
end $$;
insert into public.story_chapter_likes (id, user_id, story_id, chapter_id)
values ('00000000-0000-4000-8000-00000000aa01', '00000000-0000-4000-8000-0000000000e2', (select id from t.ids where name = 'story'), (select id from t.ids where name = 'ch1'))
on conflict (id) do update set deleted_at = excluded.deleted_at, chapter_id = excluded.chapter_id;
do $$ begin assert t.counts() = '1/0', format('the same upload again changes nothing, got %s', t.counts()); end $$;
update public.story_chapter_likes set deleted_at = now(), chapter_id = (select id from t.ids where name = 'ch2') where id = '00000000-0000-4000-8000-00000000aa01';
do $$ begin
  assert t.counts() = '0/0', format('unliking takes it back, got %s', t.counts());
  assert (select chapter_id from public.story_chapter_likes) = (select id from t.ids where name = 'ch1'), 'an update keeps the chapter';
end $$;
update public.story_chapter_likes set deleted_at = null where id = '00000000-0000-4000-8000-00000000aa01';
insert into public.story_chapter_likes (user_id, story_id, chapter_id)
values ('00000000-0000-4000-8000-0000000000e2', (select id from t.ids where name = 'story'), (select id from t.ids where name = 'ch2'));
do $$ begin assert t.counts() = '2/0', format('the story counts the likes of its chapters, got %s', t.counts()); end $$;

-- 2. AC-ST11: a learner likes only for themselves, only a chapter they can read, once per chapter, and never writes the counts.
select t.expect_error(format($q$insert into public.story_chapter_likes (user_id, story_id, chapter_id) values ('00000000-0000-4000-8000-0000000000e3', %L, %L)$q$,
  (select id from t.ids where name = 'story'), (select id from t.ids where name = 'ch1')), '42501');
select t.expect_error(format($q$insert into public.story_chapter_likes (user_id, story_id, chapter_id) values ('00000000-0000-4000-8000-0000000000e2', %L, %L)$q$,
  (select id from t.ids where name = 'story'), (select id from t.ids where name = 'draft')), '42501');
select t.expect_error(format($q$insert into public.story_chapter_likes (user_id, story_id, chapter_id) values ('00000000-0000-4000-8000-0000000000e2', %L, %L)$q$,
  (select id from t.ids where name = 'story'), (select id from t.ids where name = 'ch1')), '23505');
select t.expect_error($q$delete from public.story_chapter_likes$q$, '42501');
select t.expect_error($q$update public.story_stats set like_count = 99$q$, '42501');
do $$ begin assert (select like_count from public.story_stats) = 2, 'a learner reads the published story''s counts'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin assert (select count(*) from public.story_chapter_likes) = 0, 'another learner does not see who liked'; end $$;

-- 3. Readers: a learner with a reading position counts once.
select public.fc_stories_save_reading_position((select id from t.ids where name = 'story'), null, null, 0, null, 0, '[]'::jsonb, now());
select public.fc_stories_save_reading_position((select id from t.ids where name = 'story'), (select id from t.ids where name = 'ch1'), null, 0, null, 0.5, '[]'::jsonb, now());
do $$ begin assert t.counts() = '2/1', format('a reader counts once, got %s', t.counts()); end $$;

-- 4. A hidden story's counts are not readable; a deleted one takes its counts with it.
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_story_status((select id from t.ids where name = 'story'), 'hidden');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin assert (select count(*) from public.story_stats) = 0, 'a hidden story''s counts are not readable'; end $$;
update public.story_chapter_likes set deleted_at = now() where chapter_id = (select id from t.ids where name = 'ch2');
do $$ begin assert t.counts() = '1/1', format('an unlike of a hidden story still uploads, got %s', t.counts()); end $$;
reset role;
delete from public.stories where id = (select id from t.ids where name = 'story');
do $$ begin assert t.counts() = 'none', 'a deleted story takes its counts and likes with it'; end $$;

rollback;
select 'story-likes: ok' as result;
