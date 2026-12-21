-- Paragraph comments, server side (WBS 21.12; docs/product/features/stories.md STY-30..STY-36, STY-39, STY-40, AC-ST06, AC-ST07, AC-ST11).
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 writer  ...e3, ...e4, ...e5 other readers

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
-- The page of paragraph p1 as the current reader sees it.
create function t.page() returns jsonb language sql as $$ select public.fc_stories_list_comments(t.id('ch1'), t.id('p1')) $$;
grant execute on function t.page() to public;
create function t.count_p1() returns integer language sql as $$
  select coalesce((select comment_count from public.fc_stories_count_chapter_comments(t.id('ch1')) where paragraph_id = t.id('p1')), 0)
$$;
grant execute on function t.count_p1() to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'writer@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'three@example.test'),
  ('00000000-0000-4000-8000-0000000000e4', 'four@example.test'),
  ('00000000-0000-4000-8000-0000000000e5', 'five@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'editor');
insert into public.user_profiles (user_id, display_name) values ('00000000-0000-4000-8000-0000000000e2', 'Lan');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into t.ids values ('p1', '00000000-0000-4000-8000-00000000b001'), ('p2', '00000000-0000-4000-8000-00000000b002');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Talk', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));
insert into t.ids values ('draft', public.fc_stories_save_chapter(null, t.id('story'), 'Draft'));
select public.fc_stories_save_chapter_content(t.id('ch1'),
  ('[{"id": "' || t.id('p1') || '", "kind": "text", "text": "Hi."}, {"id": "' || t.id('p2') || '", "kind": "text", "text": "Bye."}]')::jsonb);
select public.fc_stories_save_chapter_content(t.id('draft'), ('[{"id": "' || gen_random_uuid() || '", "kind": "text", "text": "Soon."}]')::jsonb);
select public.fc_stories_set_chapter_status(t.id('ch1'), 'published');
select public.fc_stories_set_story_status(t.id('story'), 'published');

-- 1. AC-ST06: a posted comment shows at once for another reader, with the writer's display name and never the e-mail (STY-39);
--    a retry with the same id returns the same comment (STY-30 resend after a lost answer).
select t.as_user('00000000-0000-4000-8000-0000000000e2');
insert into t.ids values ('c1', '00000000-0000-4000-8000-00000000c001');
select public.fc_stories_add_comment(t.id('c1'), t.id('ch1'), t.id('p1'), null, '  First!  ');
select public.fc_stories_add_comment(t.id('c1'), t.id('ch1'), t.id('p1'), null, 'First!');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$
declare v jsonb := t.page();
begin
  assert jsonb_array_length(v->'items') = 1, format('one comment, got %s', v);
  assert v#>>'{items,0,body}' = 'First!', 'the body is trimmed';
  assert v#>>'{items,0,author_name}' = 'Lan', 'the display name is shown';
  assert v::text not like '%example.test%', 'no e-mail is ever returned';
  assert (v#>>'{items,0,is_own}')::boolean is false, 'another reader does not own it';
  assert t.count_p1() = 1, 'the paragraph counts one comment';
end $$;
select t.expect_error($q$select public.fc_stories_add_comment('00000000-0000-4000-8000-00000000c001', t.id('ch1'), t.id('p1'), null, 'mine')$q$, '42501');

-- 2. STY-31: only a published chapter and one of its live paragraphs, 1 to 1000 characters; nothing for a reader signed out.
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('draft'), null, null, 'early')$q$, '22023');
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), gen_random_uuid(), null, 'where')$q$, '22023');
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p1'), null, '   ')$q$, '22023');
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p1'), null, repeat('a', 1001))$q$, '22023');
select t.expect_error($q$select public.fc_stories_list_comments(t.id('draft'), null)$q$, '22023');
select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), null, null, 'About the whole chapter');
do $$ begin
  assert (select comment_count from public.fc_stories_count_chapter_comments(t.id('ch1')) where paragraph_id is null) = 1,
    'a chapter comment is counted on its own thread';
end $$;

-- 3. STY-32: a reply to a reply is stored on the root; replies come oldest first under their root.
insert into t.ids values ('r1', gen_random_uuid()), ('r2', gen_random_uuid());
select public.fc_stories_add_comment(t.id('r1'), t.id('ch1'), t.id('p1'), t.id('c1'), 'Reply one');
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_stories_add_comment(t.id('r2'), t.id('ch1'), t.id('p1'), t.id('r1'), 'Reply two');
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p2'), t.id('c1'), 'wrong paragraph')$q$, '22023');
do $$
declare v jsonb := t.page();
begin
  assert (select parent_id from public.fc_stories_list_comments(t.id('ch1'), t.id('p1')) x, jsonb_array_elements(x->'items'->0->'replies') r(e),
          lateral (select (e->>'parent_id')::uuid as parent_id) y where e->>'id' = t.id('r2')::text) = t.id('c1'), 'the reply is on the root';
  assert v#>>'{items,0,replies,0,body}' = 'Reply one' and v#>>'{items,0,replies,1,body}' = 'Reply two', format('oldest first, got %s', v);
  assert t.count_p1() = 3, 'the count includes replies';
end $$;

-- 4. STY-33: the writer edits (marked edited) and deletes; a deleted root with replies stays as a placeholder without its text.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_stories_edit_comment(t.id('c1'), 'First, edited');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_error($q$select public.fc_stories_edit_comment(t.id('c1'), 'not mine')$q$, '22023');
select t.expect_error($q$select public.fc_stories_delete_comment(t.id('c1'))$q$, '22023');
do $$ begin
  assert (t.page()#>>'{items,0,is_edited}')::boolean, 'an edit is labelled';
  assert t.page()#>>'{items,0,body}' = 'First, edited', 'the new text shows';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_stories_delete_comment(t.id('c1'));
select public.fc_stories_delete_comment(t.id('c1'));
do $$
declare v jsonb := t.page();
begin
  assert v#>>'{items,0,status}' = 'deleted' and v#>'{items,0,body}' = 'null'::jsonb, format('a placeholder without text, got %s', v);
  assert v#>'{items,0,author_name}' = 'null'::jsonb, 'nor its writer';
  assert jsonb_array_length(v#>'{items,0,replies}') = 2, 'the replies stay';
  assert t.count_p1() = 2, 'the deleted comment no longer counts';
end $$;

-- 5. STY-35, STY-36, AC-ST07: one report per reader, never one's own; at the threshold the comment hides from others, its writer
--    still sees it labelled.
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_error($q$select public.fc_stories_report_comment(t.id('r2'), 'other', '  ')$q$, '22023');
select t.expect_error($q$select public.fc_stories_report_comment(t.id('r2'), 'rude', null)$q$, '22023');
select public.fc_stories_report_comment(t.id('r2'), 'spam', null);
select t.expect_error($q$select public.fc_stories_report_comment(t.id('r2'), 'spam', null)$q$, 'SC003');
do $$ begin assert (t.page()#>>'{items,0,replies,1,has_reported}')::boolean, 'the reader sees they reported it'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select t.expect_error($q$select public.fc_stories_report_comment(t.id('r2'), 'spam', null)$q$, '22023');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_stories_report_comment(t.id('r2'), 'abuse', null);
select t.as_user('00000000-0000-4000-8000-0000000000e5');
select public.fc_stories_report_comment(t.id('r2'), 'other', 'Off topic');
do $$ begin
  assert jsonb_array_length(t.page()#>'{items,0,replies}') = 1, 'the reported reply is hidden from other readers';
  assert t.count_p1() = 1, 'a hidden comment is not counted';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
do $$ begin
  assert t.page()#>>'{items,0,replies,1,status}' = 'auto_hidden', 'its writer still sees it, labelled';
end $$;

-- 6. STY-34, STY-37, AC-ST11: a banned account and an account over the rate limit cannot comment.
reset role;
update public.app_settings set value = '2' where key = 'stories.comment_rate_per_minute';
insert into public.story_comment_bans (user_id, until, reason) values ('00000000-0000-4000-8000-0000000000e3', now() + interval '1 day', 'Spam');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p2'), null, 'let me')$q$, 'SC001');
select t.as_user('00000000-0000-4000-8000-0000000000e5');
select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p2'), null, 'one');
select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p2'), null, 'two');
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p2'), null, 'three')$q$, 'SC002');

-- 7. No direct access to the tables; a deleted paragraph takes its comments out of sight (ST10).
select t.expect_error($q$select * from public.story_comments$q$, '42501');
select t.expect_error($q$select * from public.story_comment_reports$q$, '42501');
reset role;
update public.story_paragraphs set deleted_at = now() where id = '00000000-0000-4000-8000-00000000b001';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select t.expect_error($q$select t.page()$q$, '22023');
do $$ begin assert t.count_p1() = 0, 'a deleted paragraph shows no count'; end $$;

-- 8. Paging: newest root first, 20 a page, then the rest.
reset role;
update public.app_settings set value = '100' where key = 'stories.comment_rate_per_minute';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p2'), null, 'Page ' || i) from generate_series(1, 21) i;
do $$
declare
  v jsonb := public.fc_stories_list_comments(t.id('ch1'), t.id('p2'));
  w jsonb;
begin
  assert jsonb_array_length(v->'items') = 20 and (v->>'has_more')::boolean, format('a full first page, got %s items', jsonb_array_length(v->'items'));
  assert v#>>'{items,0,body}' = 'Page 21', 'newest first';
  w := public.fc_stories_list_comments(t.id('ch1'), t.id('p2'), (v#>>'{items,19,created_at}')::timestamptz);
  assert jsonb_array_length(w->'items') = 3 and not (w->>'has_more')::boolean, format('the rest, got %s', jsonb_array_length(w->'items'));
end $$;

-- 9. Story-level bottom-of-page comments (chapter_id is null, paragraph_id is null), likes, popular sort + cursor paging, and reply notification.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
insert into t.ids values ('sc1', gen_random_uuid()), ('sc2', gen_random_uuid()), ('sc3', gen_random_uuid()), ('sr1', gen_random_uuid());
select public.fc_stories_add_comment(t.id('sc1'), null, null, null, 'Love this story', t.id('story'));
select public.fc_stories_add_comment(t.id('sc2'), null, null, null, 'Second story comment', t.id('story'));
select public.fc_stories_add_comment(t.id('sc3'), null, null, null, 'Third story comment', t.id('story'));
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), null, t.id('p2'), null, 'bad target', t.id('story'))$q$, '22023');
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_stories_add_comment(t.id('sr1'), null, null, t.id('sc1'), 'Me too!', t.id('story'));
do $$
declare
  v jsonb;
  liked jsonb;
  unliked jsonb;
  pop1 jsonb;
  pop2 jsonb;
begin
  v := public.fc_stories_list_comments(null, null, null, 20, t.id('story'), 'newest');
  assert (v->>'total_count')::int = 4, format('3 roots + 1 reply = 4 total, got %s', v->>'total_count');
  assert v#>>'{items,0,id}' = t.id('sc3')::text, 'newest root first on story thread';
  liked := public.fc_stories_toggle_comment_like(t.id('sc1'));
  assert (liked->>'like_count')::int = 1 and (liked->>'is_liked')::boolean, format('like toggled on, got %s', liked);
  unliked := public.fc_stories_toggle_comment_like(t.id('sc1'));
  assert (unliked->>'like_count')::int = 0 and not (unliked->>'is_liked')::boolean, format('like toggled off, got %s', unliked);
  perform public.fc_stories_toggle_comment_like(t.id('sc1'));
  pop1 := public.fc_stories_list_comments(null, null, null, 2, t.id('story'), 'popular');
  assert v#>>'{items,0,id}' <> pop1#>>'{items,0,id}' and pop1#>>'{items,0,id}' = t.id('sc1')::text, format('most liked root first, got %s', pop1);
  assert (pop1#>>'{items,0,like_count}')::int = 1 and (pop1#>>'{items,0,is_liked}')::boolean, 'like fields returned on comment';
  assert (pop1->>'has_more')::boolean, 'popular page 1 has more';
  pop2 := public.fc_stories_list_comments(
    null, null,
    (pop1#>>'{items,1,created_at}')::timestamptz,
    2,
    t.id('story'),
    'popular',
    (pop1#>>'{items,1,like_count}')::int,
    (pop1#>>'{items,1,id}')::uuid
  );
  assert jsonb_array_length(pop2->'items') = 1 and pop2#>>'{items,0,id}' = t.id('sc2')::text and not (pop2->>'has_more')::boolean,
    format('popular cursor page 2 returns remaining root without duplicates, got %s', pop2);
end $$;
select t.expect_error($q$select public.fc_stories_toggle_comment_like(t.id('c1'))$q$, '22023');
select t.expect_error($q$select * from public.story_comment_likes$q$, '42501');
reset role;
do $$ begin
  assert exists (
    select 1 from public.notifications
    where kind = 'story.comment_reply'
      and recipient_id = '00000000-0000-4000-8000-0000000000e2'
      and payload->>'story_id' = t.id('story')::text
      and payload->>'chapter_id' is null
      and payload->>'comment_id' = t.id('sc1')::text
  ), 'story-level reply creates notification with null chapter_id';
end $$;

rollback;
