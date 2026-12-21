-- A teacher's own media (WBS-EDU-BE-013, migration 20261114120000_edu_personal_media.sql; EDU_PLATFORM E30, E35, AC-35).
-- Only the database side, as media-library.sql: R2 is never touched here.
--   ...d1 editor   ...d2 teacher A   ...d3 teacher B   ...d4 learner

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

alter role service_role bypassrls;
grant all on all tables in schema public to service_role;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000d2', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000d3', 'b@example.test'),
  ('00000000-0000-4000-8000-0000000000d4', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000d1', 'editor'),
  ('00000000-0000-4000-8000-0000000000d2', 'teacher'),
  ('00000000-0000-4000-8000-0000000000d3', 'teacher');

set local role service_role;

-- 1. Who uploads where: a teacher into their own space only; a learner nowhere; an unknown space is refused.
do $$ begin
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d2', gen_random_uuid(), 'image/png', 1000, 'a.png')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d4', gen_random_uuid(), 'image/png', 1000, 'a.png', 300, 'personal')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d2', gen_random_uuid(), 'image/png', 1000, 'a.png', 300, 'org')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d2', gen_random_uuid(), 'image/gif', 1000, 'a.gif', 300, 'personal')$q$, '23514');
  -- The space is decided by the server: the ticket's owner is the verified actor.
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001', 'image/png', 6000, 'mine.png', 300, 'personal');
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000002', 'image/png', 6000, 'system.png');
  assert (select owner_user_id from public.media_uploads where id = 'aaaaaaaa-0000-4000-8000-000000000001') = '00000000-0000-4000-8000-0000000000d2', 'personal ticket owned by A';
  assert (select owner_user_id from public.media_uploads where id = 'aaaaaaaa-0000-4000-8000-000000000002') is null, 'system ticket has no owner';
end $$;

-- 2. Finishing: only the owner finishes a personal ticket (no editor role needed); the asset carries the owner, no admin audit.
do $$ begin
  perform t.expect_error($q$select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000d3', 'aaaaaaaa-0000-4000-8000-000000000001', 'image/png', 6000, 'png')$q$, '42501');
  perform t.expect_error($q$select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'image/png', 6000, 'png')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_get_upload('00000000-0000-4000-8000-0000000000d3', 'aaaaaaaa-0000-4000-8000-000000000001')$q$, '42501');
  -- A teacher still cannot touch a system ticket.
  perform t.expect_error($q$select public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000002', 'image/png', 6000, 'png')$q$, '42501');
  assert (select status from public.fc_media_get_upload('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001')) = 'pending', 'owner reads the ticket';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001', 'image/png', 6000, 'png') = 'registered', 'owner registers';
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000002', 'image/png', 6000, 'png') = 'registered', 'system flow unchanged';
  assert (select owner_user_id from public.media_assets where id = 'aaaaaaaa-0000-4000-8000-000000000001') = '00000000-0000-4000-8000-0000000000d2', 'asset owned by A';
  assert not exists (select 1 from public.admin_audit_logs where target_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'no admin audit for a personal file';
  assert exists (select 1 from public.admin_audit_logs where target_id = 'aaaaaaaa-0000-4000-8000-000000000002' and action = 'content.media_added'), 'system file audited';
end $$;

-- 3. A personal file is never published: no public copy, no CDN URL, whoever asks; the table refuses it too.
do $$ begin
  perform t.expect_error($q$select * from public.fc_media_prepare_publish('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001')$q$, '42501');
  perform t.expect_error($q$select public.fc_media_commit_publish('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_prepare_publish('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001')$q$, '42501');
  perform t.expect_error($q$update public.media_assets set status = 'published' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$q$, '23514');
  assert not exists (select 1 from public.fc_media_public_keys() k where k = 'aaaaaaaa-0000-4000-8000-000000000001.png'), 'not among the public keys';
end $$;

-- 4. Reading (AC-35): the owner gets it as a draft (a signed URL); the editor, teacher B and a learner see nothing.
do $$ begin
  assert (select status from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001')) = 'draft', 'owner reads a draft';
  assert not exists (select 1 from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000d3', 'aaaaaaaa-0000-4000-8000-000000000001')), 'teacher B sees nothing';
  assert not exists (select 1 from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001')), 'the editor sees nothing';
  assert not exists (select 1 from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000d4', 'aaaaaaaa-0000-4000-8000-000000000001')), 'a learner sees nothing';
  assert exists (select 1 from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000002')), 'the editor still reads a system draft';
  assert not exists (select 1 from public.fc_media_resolve_asset('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000002')), 'a teacher does not read a system draft';
end $$;
reset role;

-- 5. Lists: the admin library has system files only; each teacher lists their own.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d1', true);
do $$ begin
  assert (select array_agg(id::text) from public.fc_media_list_media()) = array['aaaaaaaa-0000-4000-8000-000000000002'], 'admin list without personal files';
  -- The paged list (admin table): the same files, a total on every row, filters and sort on a whitelist, wildcards literal.
  assert (select array_agg(id::text) from public.fc_media_list_media_page()) = array['aaaaaaaa-0000-4000-8000-000000000002'] and (select max(total) from public.fc_media_list_media_page()) = 1, 'paged list without personal files';
  assert (select count(*) from public.fc_media_list_media_page(p_state => 'published')) = 0 and (select count(*) from public.fc_media_list_media_page(p_state => 'draft', p_kind => 'image')) = 1, 'state and kind filters';
  assert (select count(*) from public.fc_media_list_media_page(p_search => '%')) = 0, 'wildcards in the search are literal';
  assert (select count(*) from public.fc_media_list_media_page(p_limit => 1, p_offset => 5)) = 0, 'a page past the end is empty';
  perform t.expect_error($q$select * from public.fc_media_list_media_page(p_sort => 'path_asc')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_media_list_media_page(p_state => 'all')$q$, '22023');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d2', true);
do $$ begin
  assert jsonb_array_length(public.fc_media_list_my_media()) = 1 and public.fc_media_list_my_media() -> 0 ->> 'original_name' = 'mine.png', 'A lists their file';
  perform t.expect_error($q$select * from public.fc_media_list_media()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_list_media_page()$q$, '42501');
  perform t.expect_error($q$select public.fc_media_check_actor_upload_personal('00000000-0000-4000-8000-0000000000d2')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d2', gen_random_uuid(), 'image/png', 1000, 'a.png', 300, 'personal')$q$, '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d3', true);
do $$ begin
  assert jsonb_array_length(public.fc_media_list_my_media()) = 0, 'B lists nothing of A';
  assert (select count(*) from public.fc_media_get_my_media_rules()) = 10, 'a teacher reads the upload rules (UI-011)';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000d4', true);
select t.expect_error($q$select * from public.fc_media_get_my_media_rules()$q$, '42501');
reset role;

-- 6. E30: A loses the role but owns a question group, so may still upload into their space; with no content at all, may not.
delete from public.user_roles where user_id in ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000d3');
insert into public.question_groups (skill, kind, body, source_id, owner_user_id)
  values ('reading', 'passage', 'A', public.fc_content_get_self_authored_source_id(), '00000000-0000-4000-8000-0000000000d2');
set local role service_role;
do $$ begin
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d2', gen_random_uuid(), 'image/png', 1000, 'still.png', 300, 'personal');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000d3', gen_random_uuid(), 'image/png', 1000, 'b.png', 300, 'personal')$q$, '42501');
end $$;

-- 7. Deleting: B and the editor cannot delete A's file; A can, and only the private object is queued for removal.
do $$
declare v_kinds text[];
begin
  perform t.expect_error($q$select * from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000d3', 'aaaaaaaa-0000-4000-8000-000000000001')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001')$q$, '42501');
  select array_agg(kind order by kind) into v_kinds from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001');
  assert v_kinds = array['delete_private_object'], format('only the private object: %s', v_kinds);
  assert not exists (select 1 from public.media_assets where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'deleted';
  -- A system file keeps the editor-only path.
  perform t.expect_error($q$select * from public.fc_media_delete_asset('00000000-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000002')$q$, '42501');
end $$;
reset role;

rollback;
select 'personal-media: ok';
