-- Server-side rules of content tags and sources (WBS 8.1), run by scripts/test-db.sh.
--   ...a1 admin  ...a2 editor  ...a3 learner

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

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a2', 'editor');

-- 1. A learner reaches nothing.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_content_list_content_tags()$q$, '42501');
  perform t.expect_error($q$select public.fc_content_save_content_tag(null, 'topic', 'travel', 'Travel')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_content_list_content_sources()$q$, '42501');
  perform t.expect_error($q$select * from public.content_tags$q$, '42501');
end $$;

-- 2. An editor lists the seed, creates, edits and archives tags; an admin does too; each change is audited.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$
declare v_id uuid;
begin
  assert (select count(*) from public.fc_content_list_content_tags()) = 11, 'the seed scheme is listed';
  assert (select count(*) from public.fc_content_list_content_tags('exam')) = 2, 'filter by kind';
  v_id := public.fc_content_save_content_tag(null, 'topic', 'travel', '  Travel  ', 3);
  assert (select name from public.fc_content_list_content_tags('topic')) = 'Travel', 'the name is trimmed';
  perform t.expect_error($q$select public.fc_content_save_content_tag(null, 'topic', 'travel', 'Again')$q$, '23505');
  perform t.expect_error($q$select public.fc_content_save_content_tag(null, 'bogus', 'x', 'X')$q$, '23514');
  perform t.expect_error($q$select public.fc_content_save_content_tag(null, 'topic', 'Bad Slug', 'X')$q$, '23514');
  perform public.fc_content_save_content_tag(v_id, 'topic', 'travel-talk', 'Travel talk', 4);
  perform public.fc_content_archive_content_tag(v_id, true);
  assert (select count(*) from public.fc_content_list_content_tags('topic')) = 0, 'an archived tag is hidden';
  assert (select count(*) from public.fc_content_list_content_tags('topic', true)) = 1, 'unless archived ones are asked for';
  perform public.fc_content_archive_content_tag(v_id, false);
  assert (select count(*) from public.fc_content_list_content_tags('topic')) = 1, 'restored';
  perform t.expect_error($q$select public.fc_content_archive_content_tag(gen_random_uuid(), true)$q$, '22023');
  perform t.expect_error($q$select * from public.fc_admin_list_audit_logs()$q$, '42501');
end $$;

-- 3. Sources: a licensed one must say where its proof is; unknown is allowed but flagged by its value.
do $$
declare v_id uuid;
begin
  perform t.expect_error($q$select public.fc_content_save_content_source(null, 'Publisher', null, null, 'licensed', null)$q$, '23514');
  perform t.expect_error($q$select public.fc_content_save_content_source(null, 'Site', null, 'ftp://x', 'unknown', null)$q$, '23514');
  perform t.expect_error($q$select public.fc_content_save_content_source(null, 'Site', null, null, 'free', null)$q$, '23514');
  v_id := public.fc_content_save_content_source(null, 'Our team', ' A. Writer ', 'https://example.test/about', 'self_authored', null);
  perform public.fc_content_save_content_source(null, 'Publisher', null, null, 'licensed', 'Contract 2026-11');
  assert (select count(*) from public.fc_content_list_content_sources()) = 2, 'two sources';
  assert (select author from public.fc_content_list_content_sources() where id = v_id) = 'A. Writer', 'author is trimmed';
  perform public.fc_content_save_content_source(v_id, 'Our team', null, null, 'self_authored', null);
  assert (select author from public.fc_content_list_content_sources() where id = v_id) is null, 'an emptied field becomes null';
  perform public.fc_content_archive_content_source(v_id, true);
  assert (select count(*) from public.fc_content_list_content_sources()) = 1, 'an archived source is hidden';
end $$;

-- 3b. The paged lists (admin tables): search, filters, whitelisted sort, total on every row, a learner is refused.
do $$ begin
  assert (select count(*) from public.fc_content_list_content_sources_page()) = 2 and (select max(total) from public.fc_content_list_content_sources_page(p_limit => 1)) = 2, 'every source, archived too';
  assert (select count(*) from public.fc_content_list_content_sources_page(p_state => 'active')) = 1, 'active filter';
  assert (select count(*) from public.fc_content_list_content_sources_page(p_state => 'archived')) = 1, 'archived filter';
  assert (select count(*) from public.fc_content_list_content_sources_page(p_state => 'archived', p_search => '%')) = 0, 'wildcards are literal';
  assert (select count(*) from public.fc_content_list_content_sources_page(p_license => 'licensed')) = 1, 'license filter';
  assert (select count(*) from public.fc_content_list_content_sources_page(p_state => 'archived', p_limit => 1, p_offset => 5)) = 0, 'a page past the end is empty';
  assert (select count(*) from public.fc_content_list_content_tags_page()) = (select count(*) from public.fc_content_list_content_tags(p_include_archived => true)), 'tags page holds every tag';
  assert (select max(total) from public.fc_content_list_content_tags_page(p_limit => 1)) = (select count(*) from public.fc_content_list_content_tags(p_include_archived => true)), 'total of the whole set';
  assert (select count(*) from public.fc_content_list_content_tags_page(p_state => 'archived')) = (select count(*) from public.fc_content_list_content_tags(p_include_archived => true) where archived_at is not null), 'archived tags';
  perform t.expect_error($q$select * from public.fc_content_list_content_tags_page(p_sort => 'id_asc')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_content_list_content_sources_page(p_state => 'all')$q$, '22023');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_content_list_content_tags_page()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_content_list_content_sources_page()$q$, '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);

-- 4. The admin sees every change in the audit log.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.tag_created')) = 1, 'tag created is audited';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.tag_updated')) = 1, 'tag updated is audited';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.tag_archived')) = 1 and (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.tag_restored')) = 1, 'archive and restore are audited';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.source_created')) = 2, 'sources created are audited';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.source_archived')) = 1, 'source archive is audited';
  assert (select actor_email from public.fc_admin_list_audit_logs(p_action => 'content.tag_created')) = 'editor@example.test', 'by whom';
end $$;

rollback;
select 'content-taxonomy: ok' as result;
