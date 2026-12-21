-- Comment moderation, server side (WBS 21.13; docs/product/features/stories.md STY-36..STY-38, AC-ST07, AC-ST11).
-- Run by scripts/test-db.sh with every migration applied.
--   ...e1 editor  ...e2 writer  ...e3, ...e4, ...e5 readers  ...a1 admin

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
create function t.queue() returns jsonb language sql as $$ select public.fc_stories_list_comment_reports() $$;
grant execute on function t.queue() to public;
create function t.page() returns jsonb language sql as $$ select public.fc_stories_list_comments(t.id('ch1'), t.id('p1')) $$;
grant execute on function t.page() to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'writer@example.test'),
  ('00000000-0000-4000-8000-0000000000e3', 'three@example.test'),
  ('00000000-0000-4000-8000-0000000000e4', 'four@example.test'),
  ('00000000-0000-4000-8000-0000000000e5', 'five@example.test'),
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e1', 'editor'),
  ('00000000-0000-4000-8000-0000000000a1', 'admin');
insert into public.user_profiles (user_id, display_name) values ('00000000-0000-4000-8000-0000000000e2', 'Lan');
insert into public.media_assets (id, object_path, kind, mime_type, size_bytes, original_name, status, published_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1.webp', 'image', 'image/webp', 1000, 'cover.webp', 'published', now());
insert into t.ids values ('p1', '00000000-0000-4000-8000-00000000b001'),
  ('c1', '00000000-0000-4000-8000-00000000c001'), ('c2', '00000000-0000-4000-8000-00000000c002'), ('c3', '00000000-0000-4000-8000-00000000c003');

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.ids values ('story', public.fc_stories_save_story(null, 'Talk', '', '00000000-0000-4000-8000-0000000000f1', 5::smallint, null, null, false, false, null));
insert into t.ids values ('ch1', public.fc_stories_save_chapter(null, t.id('story'), 'One'));
select public.fc_stories_save_chapter_content(t.id('ch1'), ('[{"id": "' || t.id('p1') || '", "kind": "text", "text": "Hi."}]')::jsonb);
select public.fc_stories_set_chapter_status(t.id('ch1'), 'published');
select public.fc_stories_set_story_status(t.id('story'), 'published');

select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_stories_add_comment(t.id('c1'), t.id('ch1'), t.id('p1'), null, 'Rude words');
select public.fc_stories_add_comment(t.id('c2'), t.id('ch1'), t.id('p1'), null, 'Spoiler: they win');
select public.fc_stories_add_comment(t.id('c3'), t.id('ch1'), t.id('p1'), null, 'Nice chapter');

-- 1. AC-ST07, STY-36: three reports hide c1 automatically, one report leaves c2 visible. The queue lists the auto-hidden comment first,
--    with its reasons and notes, where it was written and who wrote it; a comment nobody reported is not in it.
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select public.fc_stories_report_comment(t.id('c1'), 'abuse', null);
select public.fc_stories_report_comment(t.id('c2'), 'spoiler', null);
select t.as_user('00000000-0000-4000-8000-0000000000e4');
select public.fc_stories_report_comment(t.id('c1'), 'abuse', null);
select public.fc_stories_report_comment(t.id('c2'), 'spoiler', null);
select t.as_user('00000000-0000-4000-8000-0000000000e5');
select public.fc_stories_report_comment(t.id('c1'), 'other', 'insults');
select t.as_user('00000000-0000-4000-8000-0000000000a1');
do $$
declare v jsonb := t.queue();
begin
  assert jsonb_array_length(v) = 2, format('two reported comments, got %s', v);
  assert v#>>'{0,id}' = t.id('c1')::text and v#>>'{0,status}' = 'auto_hidden', 'the auto-hidden comment comes first';
  assert (v#>>'{0,report_count}')::int = 3 and (v#>>'{0,reasons,abuse}')::int = 2 and (v#>>'{0,reasons,other}')::int = 1, 'reports by reason';
  assert v#>'{0,notes}' = '["insults"]'::jsonb, 'the notes of the open reports';
  assert v#>>'{0,author_name}' = 'Lan' and v#>>'{0,story_title}' = 'Talk' and v#>>'{0,chapter_title}' = 'One', 'who wrote it, where';
  assert (v#>>'{0,chapter_position}')::int = 1 and v#>>'{0,author_banned_until}' is null, 'chapter number; the writer is not banned';
  assert v#>>'{1,id}' = t.id('c2')::text and v#>>'{1,status}' = 'visible', 'one report below the threshold stays visible';
  assert v::text not like '%example.test%', 'no e-mail';
end $$;

-- 2. STY-37: only an admin moderates. An editor, a reader and the writer cannot read the queue, decide or ban.
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_error($q$select public.fc_stories_list_comment_reports()$q$, '42501');
select t.expect_error($q$select public.fc_stories_moderate_comment(t.id('c1'), 'keep')$q$, '42501');
select t.expect_error($q$select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000e2', 'infinity', 'spam')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error($q$select public.fc_stories_moderate_comment(t.id('c1'), 'keep')$q$, '42501');

-- 3. AC-ST07: the admin keeps c1: the reports are resolved, the auto-hide is undone and other readers see it again; it leaves the queue.
--    Keeping it again writes no second audit row. Unknown actions and a hide without a reason are refused.
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select t.expect_error($q$select public.fc_stories_moderate_comment(t.id('c1'), 'pin')$q$, '22023');
select t.expect_error($q$select public.fc_stories_moderate_comment(t.id('c1'), 'hide', '   ')$q$, '22023');
select t.expect_error($q$select public.fc_stories_moderate_comment(gen_random_uuid(), 'keep')$q$, '22023');
select public.fc_stories_moderate_comment(t.id('c1'), 'keep');
select public.fc_stories_moderate_comment(t.id('c1'), 'keep');
do $$
declare v jsonb := t.queue();
begin
  assert jsonb_array_length(v) = 1 and v#>>'{0,id}' = t.id('c2')::text, format('only c2 is left, got %s', v);
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$
declare v jsonb := t.page();
begin
  assert (select count(*) from jsonb_array_elements(v->'items') i where i->>'id' = t.id('c1')::text and i->>'status' = 'visible') = 1, 'c1 shows again';
end $$;
-- One report per reader and comment (STY-35), even once a report is resolved: the same reader cannot report it again.
select t.expect_error($q$select public.fc_stories_report_comment(t.id('c1'), 'abuse', null)$q$, 'SC003');

-- 4. AC-ST07, STY-38: the admin hides c2 with a reason: the reports are resolved, other readers no longer see it, the writer sees it
--    labelled with the reason and receives one story.comment_hidden notification (group story) that names the story.
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select public.fc_stories_moderate_comment(t.id('c2'), 'hide', 'Spoils the ending');
select public.fc_stories_moderate_comment(t.id('c2'), 'hide', 'Spoils the ending');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$
declare v jsonb := t.page();
begin
  assert (select count(*) from jsonb_array_elements(v->'items') i where i->>'id' = t.id('c2')::text) = 0, 'other readers no longer see c2';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$
declare v jsonb := t.page();
begin
  assert (select count(*) from jsonb_array_elements(v->'items') i
          where i->>'id' = t.id('c2')::text and i->>'status' = 'hidden' and i->>'hidden_reason' = 'Spoils the ending') = 1, 'the writer sees it hidden, with the reason';
end $$;

-- 5. STY-37: the admin deletes c3 (nobody reported it); a deleted comment cannot be decided on again.
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select public.fc_stories_moderate_comment(t.id('c3'), 'delete');
select t.expect_error($q$select public.fc_stories_moderate_comment(t.id('c3'), 'keep')$q$, '22023');

-- 6. STY-37, AC-ST11: a ban for a period stops the writer commenting (SC001); a permanent ban too; lifting it lets them comment again.
--    A ban needs a reason and an end in the future; an admin cannot ban themselves. The queue shows the writer's ban.
select t.expect_error($q$select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000e2', now() + interval '1 day', null)$q$, '22023');
select t.expect_error($q$select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000e2', now() - interval '1 day', 'spam')$q$, '22023');
select t.expect_error($q$select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000a1', 'infinity', 'spam')$q$, '22023');
select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000e2', now() + interval '7 days', 'Repeated insults');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error($q$select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p1'), null, 'again')$q$, 'SC001');
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select public.fc_stories_report_comment(t.id('c1'), 'abuse', null) is null;
do $$
declare v jsonb := t.queue();
begin
  assert v#>>'{0,id}' = t.id('c1')::text and (v#>>'{0,author_banned_until}')::timestamptz > now() + interval '6 days', format('the ban is shown, got %s', v);
end $$;
select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000e2', 'infinity', 'Repeated insults');
do $$
declare v jsonb := t.queue();
begin
  assert (v#>>'{0,author_banned_until}') = 'infinity', format('a permanent ban reads as infinity, got %s', v);
end $$;
select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000e2', null, 'Apologised');
select public.fc_stories_ban_commenter('00000000-0000-4000-8000-0000000000e2', null, null);
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_stories_add_comment(gen_random_uuid(), t.id('ch1'), t.id('p1'), null, 'Sorry') is not null;

-- 7. STY-37: every decision is audited once, with the admin as actor and the reason; the notification went to the writer only.
reset role;
do $$
begin
  assert (select count(*) from public.admin_audit_logs where action = 'story.comment_kept' and target_id = t.id('c1')::text) = 1, 'keep audited once';
  assert (select count(*) from public.admin_audit_logs where action = 'story.comment_hidden' and target_id = t.id('c2')::text
          and reason = 'Spoils the ending' and actor_id = '00000000-0000-4000-8000-0000000000a1') = 1, 'hide audited once, with the reason';
  assert (select count(*) from public.admin_audit_logs where action = 'story.comment_deleted' and target_id = t.id('c3')::text) = 1, 'delete audited';
  assert (select count(*) from public.admin_audit_logs where action = 'story.commenter_banned') = 2, 'two bans (period, then permanent)';
  assert (select count(*) from public.admin_audit_logs where action = 'story.commenter_unbanned' and reason = 'Apologised') = 1, 'one lift';
  assert (select count(*) from public.story_comment_reports where comment_id in (t.id('c2')) and resolved_at is null) = 0, 'c2 reports resolved';
  assert (select count(*) from public.notifications where kind = 'story.comment_hidden') = 1, 'one notification';
  assert (select count(*) from public.notifications where kind = 'story.comment_hidden' and recipient_id = '00000000-0000-4000-8000-0000000000e2'
          and category = 'story' and payload->>'story_title' = 'Talk' and payload->>'comment_id' = t.id('c2')::text) = 1, 'to the writer, naming the story';
end $$;

-- 8. STY-38: the notification is mandatory: a writer who switched the story group off still learns their comment was hidden.
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000e2', 'notifications.categories', '{"story": false}');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_stories_report_comment(t.id('c1'), 'spam', null) is null;
select t.as_user('00000000-0000-4000-8000-0000000000a1');
select public.fc_stories_moderate_comment(t.id('c1'), 'hide', 'Spam');
reset role;
do $$
begin
  assert (select count(*) from public.notifications where kind = 'story.comment_hidden' and recipient_id = '00000000-0000-4000-8000-0000000000e2') = 2,
    'the hide notification ignores the category switch';
end $$;

-- 9. Story-level comment reports appear in the moderation queue with null chapter_id.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
insert into t.ids values ('sc_rep', gen_random_uuid());
select public.fc_stories_add_comment(t.id('sc_rep'), null, null, null, 'Reported story comment', t.id('story'));
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select public.fc_stories_report_comment(t.id('sc_rep'), 'spam', null);
select t.as_user('00000000-0000-4000-8000-0000000000a1');
do $$
declare v jsonb := t.queue();
begin
  assert exists (
    select 1 from jsonb_array_elements(v) item
    where item->>'id' = t.id('sc_rep')::text
      and item->>'story_id' = t.id('story')::text
      and item->'chapter_id' = 'null'::jsonb
  ), format('story-level reported comment appears in moderation queue, got %s', v);
end $$;

rollback;
