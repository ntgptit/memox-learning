-- Story notifications, server side (WBS 21.14; docs/product/features/stories.md STY-45, STY-46, AC-ST04).
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 comment writer  ...e3, ...e4 readers with the story in their library  ...e5 removed it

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
-- A chapter with one block, published; its id is kept under the name.
create function t.publish(p_name text, p_title text) returns void language plpgsql as $$
begin
  insert into t.ids values (p_name, public.fc_stories_save_chapter(null, t.id('story'), p_title));
  perform public.fc_stories_save_chapter_content(t.id(p_name), ('[{"id": "' || gen_random_uuid() || '", "kind": "text", "text": "Hi."}]')::jsonb);
  perform public.fc_stories_set_chapter_status(t.id(p_name), 'published');
end;
$$;
grant execute on function t.publish(text, text) to public;
create function t.notes(p_user text, p_kind text) returns table (n bigint, total bigint) language sql security definer as $$
  select count(*), coalesce(sum(count), 0) from public.notifications where recipient_id = p_user::uuid and kind = p_kind
$$;
grant execute on function t.notes(text, text) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'writer@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'three@example.test'),
  ('00000000-0000-4000-8000-0000000000e4', 'four@example.test'),
  ('00000000-0000-4000-8000-0000000000e5', 'five@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into t.ids values ('p1', '00000000-0000-4000-8000-00000000b001');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Talk', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));
select public.fc_stories_save_chapter_content(t.id('ch1'), ('[{"id": "' || t.id('p1') || '", "kind": "text", "text": "Hi."}]')::jsonb);
select public.fc_stories_set_chapter_status(t.id('ch1'), 'published');
select public.fc_stories_set_story_status(t.id('story'), 'published');
reset role;
insert into public.user_story_library (user_id, story_id, deleted_at) values
  ('00000000-0000-4000-8000-0000000000e3', t.id('story'), null),
  ('00000000-0000-4000-8000-0000000000e4', t.id('story'), null),
  ('00000000-0000-4000-8000-0000000000e5', t.id('story'), now());

-- 1. AC-ST04, STY-45: a chapter published for the first time tells each reader who keeps the story; one who removed it and the editor hear
--    nothing. Three chapters within 30 minutes make one notice that counts three, naming the story and the latest chapter.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.publish('ch2', 'Two');
select t.publish('ch3', 'Three');
select t.publish('ch4', 'Four');
do $$
begin
  assert (select n from t.notes('00000000-0000-4000-8000-0000000000e3', 'story.new_chapter')) = 1, 'one notice for e3';
  assert (select total from t.notes('00000000-0000-4000-8000-0000000000e3', 'story.new_chapter')) = 3, 'it counts three chapters';
  assert (select total from t.notes('00000000-0000-4000-8000-0000000000e4', 'story.new_chapter')) = 3, 'e4 too';
  assert (select n from t.notes('00000000-0000-4000-8000-0000000000e5', 'story.new_chapter')) = 0, 'a removed story tells nothing';
  assert (select n from t.notes('00000000-0000-4000-8000-0000000000e1', 'story.new_chapter')) = 0, 'the editor is not told';
end $$;
reset role;
do $$
begin
  assert (select count(*) from public.notifications where kind = 'story.new_chapter' and category = 'story' and ref_kind = 'story'
          and ref_id = t.id('story') and payload->>'story_title' = 'Talk' and payload->>'chapter_title' = 'Four') = 2, 'payload: story and latest chapter';
end $$;

-- 2. STY-02: hiding a chapter and publishing it again does not tell anyone a second time.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_set_chapter_status(t.id('ch2'), 'hidden');
select public.fc_stories_set_chapter_status(t.id('ch2'), 'published');
do $$
begin
  assert (select total from t.notes('00000000-0000-4000-8000-0000000000e3', 'story.new_chapter')) = 3, 'no notice for a republished chapter';
end $$;

-- 3. AC-ST04: past the 30 minutes since the first unread notice, a new chapter starts a new notice; a notice already read is never merged into.
reset role;
update public.notifications set created_at = now() - interval '31 minutes' where recipient_id = '00000000-0000-4000-8000-0000000000e3' and kind = 'story.new_chapter';
update public.notifications set read_at = now() where recipient_id = '00000000-0000-4000-8000-0000000000e4' and kind = 'story.new_chapter';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.publish('ch5', 'Five');
do $$
begin
  assert (select n from t.notes('00000000-0000-4000-8000-0000000000e3', 'story.new_chapter')) = 2, 'a second notice after 30 minutes';
  assert (select n from t.notes('00000000-0000-4000-8000-0000000000e4', 'story.new_chapter')) = 2, 'a read notice is not merged into';
end $$;

-- 4. STY-45: a reader who switched the story group off hears nothing; a chapter of a story that is not published tells no one.
reset role;
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000e3', 'notifications.categories', '{"story": false}');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.publish('ch6', 'Six');
do $$
begin
  assert (select total from t.notes('00000000-0000-4000-8000-0000000000e3', 'story.new_chapter')) = 4, 'switched off: unchanged';
  assert (select total from t.notes('00000000-0000-4000-8000-0000000000e4', 'story.new_chapter')) = 5, 'e4 still hears (5 chapters in all)';
end $$;
select public.fc_stories_set_story_status(t.id('story'), 'hidden');
select t.publish('ch7', 'Seven');
do $$
begin
  assert (select total from t.notes('00000000-0000-4000-8000-0000000000e4', 'story.new_chapter')) = 5, 'a hidden story tells no one';
end $$;
select public.fc_stories_set_story_status(t.id('story'), 'published');

-- 5. STY-46: replies to a root comment tell its writer, merged per root while unread; a reply to a reply still tells the root's writer
--    (it is stored on the root, STY-32) and not the replier answered; nobody is told about their own reply.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
insert into t.ids values ('root', '00000000-0000-4000-8000-00000000c001'), ('r1', '00000000-0000-4000-8000-00000000c002');
select public.fc_stories_add_comment(t.id('root'), t.id('ch1'), t.id('p1'), null, 'First!') is not null;
select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p1'), t.id('root'), 'Me again') is not null;
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select public.fc_stories_add_comment(t.id('r1'), t.id('ch1'), t.id('p1'), t.id('root'), 'Agreed') is not null;
select public.fc_stories_add_comment(t.id('r1'), t.id('ch1'), t.id('p1'), t.id('root'), 'Agreed') is not null;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p1'), t.id('r1'), 'Same') is not null;
do $$
begin
  assert (select n from t.notes('00000000-0000-4000-8000-0000000000e2', 'story.comment_reply')) = 1, 'one notice per root';
  assert (select total from t.notes('00000000-0000-4000-8000-0000000000e2', 'story.comment_reply')) = 2, 'two replies by others (the retry and the own reply do not count)';
  assert (select n from t.notes('00000000-0000-4000-8000-0000000000e3', 'story.comment_reply')) = 0, 'the replier answered is not told';
end $$;
reset role;
do $$
begin
  assert (select count(*) from public.notifications where kind = 'story.comment_reply' and ref_kind = 'story_comment' and ref_id = t.id('root')
          and payload->>'story_title' = 'Talk' and payload->>'chapter_id' = t.id('ch1')::text and payload->>'paragraph_id' = t.id('p1')::text) = 1, 'the payload opens the thread';
end $$;

rollback;
