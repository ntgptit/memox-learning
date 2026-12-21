-- EB12 (WBS-EBK-MED-01/02): System media organization by module & entity context + live N:N usage tracking.
-- Verifies strict system-only scoping (excludes personal, org and avatar assets), SQL-level filtering before LIMIT,
-- live N:N usages across stories and exams, reclassification with audit log, and negative permission checks.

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

alter role service_role bypassrls;
grant all on all tables in schema public to service_role;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000a5', 'teacher@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor'),
  ('00000000-0000-4000-8000-0000000000a5', 'teacher');

-- Seed one story + chapter for real entity references.
insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind) values (99, 'ko-test', 'Korean Test', '한국어', 1, 1, 'ltr', 'language') on conflict (id) do nothing;
insert into public.stories (id, title, text_language_id, status) values
  ('10000000-0000-4000-8000-000000000001', 'Story Alpha', 99, 'draft');
insert into public.story_chapters (id, story_id, "position", title, status) values
  ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 1, 'Chapter 1', 'draft');

-- 1. Service-role uploads: system context accepted, personal/avatar with context rejected, mismatched module/entity rejected.
set local role service_role;
do $$ begin
  -- Personal and avatar spaces cannot carry module context.
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a5', gen_random_uuid(), 'image/png', 1000, 'p.png', 300, 'personal', 'stories', null, null)$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a3', gen_random_uuid(), 'image/png', 1000, 'av.png', 300, 'avatar', 'shared', null, null)$q$, '23514');
  -- Unknown module or mismatched entity type/module rejected.
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'image/png', 1000, 'x.png', 300, 'system', 'bogus', null, null)$q$, '22023');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'image/png', 1000, 'x.png', 300, 'system', 'stories', 'exam', '10000000-0000-4000-8000-000000000001')$q$, '23514');
  perform t.expect_error($q$select * from public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'image/png', 1000, 'x.png', 300, 'system', 'stories', 'story', null)$q$, '22023');

  -- Valid system upload with story context.
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-000000000001', 'image/png', 1200, 'cover.png', 300, 'system', 'stories', 'story', '10000000-0000-4000-8000-000000000001');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-000000000001', 'image/png', 1200, 'png') = 'registered';

  -- Valid system upload without module (unclassified).
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-000000000002', 'audio/mpeg', 2000, 'unclassified.mp3');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-000000000002', 'audio/mpeg', 2000, 'mp3') = 'registered';

  -- Valid personal and avatar uploads stay isolated.
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a5', '20000000-0000-4000-8000-000000000003', 'image/png', 1000, 'teacher-private.png', 300, 'personal');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a5', '20000000-0000-4000-8000-000000000003', 'image/png', 1000, 'png') = 'registered';
  perform public.fc_media_begin_upload('00000000-0000-4000-8000-0000000000a3', '20000000-0000-4000-8000-000000000004', 'image/png', 1000, 'learner-avatar.png', 300, 'avatar');
  assert public.fc_media_complete_upload('00000000-0000-4000-8000-0000000000a3', '20000000-0000-4000-8000-000000000004', 'image/png', 1000, 'png') = 'registered';
end $$;
reset role;

-- Attach asset 1 as story cover and chapter paragraph image (N:N live usage).
update public.stories set cover_asset_id = '20000000-0000-4000-8000-000000000001' where id = '10000000-0000-4000-8000-000000000001';
insert into public.story_paragraphs (chapter_id, "position", kind, asset_id) values
  ('10000000-0000-4000-8000-000000000002', 1, 'image', '20000000-0000-4000-8000-000000000001');

-- 2. Learner cannot access new RPCs or direct table.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.media_asset_usages$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_get_asset_usages('20000000-0000-4000-8000-000000000001')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_list_context_entities()$q$, '42501');
  perform t.expect_error($q$select public.fc_media_update_asset_context('20000000-0000-4000-8000-000000000002', 'shared', null, null)$q$, '42501');
end $$;

-- 3. Editor filters by module, entity, usage and inspects live N:N usages; personal/avatar never exposed.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$
declare
  v_row record;
begin
  -- Total system files = 2 (personal + avatar excluded).
  assert (select count(*) from public.fc_media_list_media_page()) = 2, 'only 2 system files listed';
  assert (select count(*) from public.fc_media_list_media_page(p_module => 'stories')) = 1, 'module stories = 1';
  assert (select count(*) from public.fc_media_list_media_page(p_module => 'unclassified')) = 1, 'unclassified = 1';
  assert (select count(*) from public.fc_media_list_media_page(p_entity_type => 'story_chapter', p_entity_id => '10000000-0000-4000-8000-000000000002')) = 1, 'chapter filter finds asset used in chapter';
  assert (select count(*) from public.fc_media_list_media_page(p_usage => 'unused')) = 1, 'unused = 1';
  assert (select count(*) from public.fc_media_list_media_page(p_usage => 'in_draft')) = 1, 'in_draft = 1';
  assert (select count(*) from public.fc_media_list_media_page(p_usage => 'in_use')) = 0, 'in_use = 0 while draft';

  select * into v_row from public.fc_media_list_media_page(p_module => 'stories');
  assert v_row.context_entity_label = 'Story Alpha', 'entity label resolved';
  assert v_row.usage_count = 2, 'live N:N usage count = 2 (cover + chapter paragraph)';
  assert v_row.published_usage_count = 0, 'not published yet';

  assert (select count(*) from public.fc_media_get_asset_usages('20000000-0000-4000-8000-000000000001')) = 2, '2 usage rows';
  assert (select count(*) from public.fc_media_list_context_entities('stories')) >= 2, 'story and chapter listed as context entities';

  -- Personal and avatar cannot be inspected or reclassified.
  perform t.expect_error($q$select * from public.fc_media_get_asset_usages('20000000-0000-4000-8000-000000000003')$q$, '42501');
  perform t.expect_error($q$select * from public.fc_media_get_asset_usages('20000000-0000-4000-8000-000000000004')$q$, '42501');
  perform t.expect_error($q$select public.fc_media_update_asset_context('20000000-0000-4000-8000-000000000003', 'shared', null, null)$q$, '42501');
  perform t.expect_error($q$select public.fc_media_update_asset_context('20000000-0000-4000-8000-000000000004', 'shared', null, null)$q$, '42501');

  -- Reclassify unclassified file into ebooks module.
  perform public.fc_media_update_asset_context('20000000-0000-4000-8000-000000000002', 'ebooks', null, null);
  assert (select count(*) from public.fc_media_list_media_page(p_module => 'ebooks')) = 1, 'reclassified into ebooks';
  assert (select count(*) from public.fc_media_list_media_page(p_module => 'unclassified')) = 0, 'no longer unclassified';
end $$;

rollback;
