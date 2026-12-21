-- Notifications for the admin queue (WBS-NTF-BE-015, migration 20261123110000_notification_admin_queue.sql; docs/product/features/notifications.md section 4.5).
-- Run by scripts/test-db.sh with every migration applied.   ...c1 super admin   ...c2 admin   ...c3 editor   ...c4 plain user

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_count(stmt text, want bigint) returns void language plpgsql as $$
declare got bigint;
begin
  execute stmt into got;
  if got is distinct from want then
    raise exception 'expected % but got % for: %', want, got, stmt;
  end if;
end;
$$;
grant execute on function t.expect_count(text, bigint) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'super@example.test'), ('00000000-0000-4000-8000-0000000000c2', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'editor@example.test'), ('00000000-0000-4000-8000-0000000000c4', 'plain@example.test');
select public.fc_accounts_grant_super_admin('super@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c2', 'admin'), ('00000000-0000-4000-8000-0000000000c3', 'editor');
insert into public.question_groups (id, skill, kind, body, source_id, owner_user_id) values
  ('00000000-0000-4000-8000-0000000000b1', 'reading', 'none', '', (select id from public.content_sources limit 1), null),
  ('00000000-0000-4000-8000-0000000000b2', 'reading', 'none', '', (select id from public.content_sources limit 1), '00000000-0000-4000-8000-0000000000c3');
insert into public.questions (id, group_id, position, skill, type, prompt, status) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000b1', 1, 'reading', 'mcq', 'Câu 1', 'draft'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000b1', 2, 'reading', 'mcq', 'Câu 2', 'draft'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000b2', 1, 'reading', 'mcq', 'Câu riêng', 'draft');
delete from public.notifications;

-- 1. A system question is sent for review: both admins are told (not the editor, not a plain user), not part of the action list, counts for the badge.
update public.questions set status = 'review' where id = '00000000-0000-4000-8000-0000000000d1';
select t.expect_count($q$select count(*) from public.notifications where kind = 'admin.queue' and recipient_id in ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c2')
  and category = 'admin' and not counts_badge and payload ->> 'queue' = 'questions_in_review' and (payload ->> 'pending')::int = 1$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c4')$q$, 0);

-- 2. A second question merges into the unread row and the number is the number waiting; approving one lowers it.
update public.questions set status = 'review' where id = '00000000-0000-4000-8000-0000000000d2';
select t.expect_count($q$select count(*) from public.notifications where kind = 'admin.queue' and count = 2 and (payload ->> 'pending')::int = 2$q$, 2);
update public.questions set status = 'approved' where id = '00000000-0000-4000-8000-0000000000d1';
select t.expect_count($q$select count(*) from public.notifications where kind = 'admin.queue' and (payload ->> 'pending')::int = 1$q$, 2);
-- Once an admin read it, the next question starts a new row for them.
update public.notifications set read_at = now() where recipient_id = '00000000-0000-4000-8000-0000000000c2';
update public.questions set status = 'draft' where id = '00000000-0000-4000-8000-0000000000d2';
update public.questions set status = 'review' where id = '00000000-0000-4000-8000-0000000000d2';
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c2'$q$, 2);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c1'$q$, 1);

-- 3. A personal question of an editor is theirs, not the queue; a save that does not change the status says nothing.
delete from public.notifications;
update public.questions set status = 'review' where id = '00000000-0000-4000-8000-0000000000d3';
update public.questions set prompt = 'Câu 2 (sửa)' where id = '00000000-0000-4000-8000-0000000000d2';
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

rollback;
