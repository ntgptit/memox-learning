-- Server-side rules of curated decks as a tree (project owner, 2026-11-19), run by scripts/test-db.sh.
--   ...a1 admin  ...a2 editor (refused)  ...a3 learner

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

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language') on conflict (id) do nothing;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', 'editor@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'learner@example.test');
select public.fc_accounts_initialize_account('00000000-0000-4000-8000-0000000000a3');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a2', 'editor');
insert into public.content_sources (id, name, url, license) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'https://example.test/team', 'self_authored');

-- 1. An admin builds a tree: root > Topic 1 (cards), Topic 2 > Tools (cards), Activities (cards).
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare v_root uuid; v_t1 uuid; v_t2 uuid; v_tools uuid; v_act uuid;
begin
  v_root := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'TOPIK I', 'TOPIK I', '', '00000000-0000-4000-8000-0000000000b1', '{}');
  v_t1 := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Family', 'Gia đình', '', '00000000-0000-4000-8000-0000000000b1', '{}', v_root);
  v_t2 := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'School', 'Trường học', '', '00000000-0000-4000-8000-0000000000b1', '{}', v_root);
  v_tools := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Tools', 'Đồ dùng', '', '00000000-0000-4000-8000-0000000000b1', '{}', v_t2);
  v_act := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Activities', 'Hoạt động', '', '00000000-0000-4000-8000-0000000000b1', '{}', v_t2);
  perform public.fc_content_save_curated_card(v_t1, null, '{"first_text":"mother","second_text":"mẹ"}');
  perform public.fc_content_save_curated_card(v_tools, null, '{"first_text":"pencil","second_text":"bút chì"}');
  perform public.fc_content_import_curated_cards(v_tools, '[{"first_text":"notebook","second_text":"vở"}]');
  perform public.fc_content_save_curated_card(v_act, null, '{"first_text":"study","second_text":"học"}');
  perform set_config('t.root', v_root::text, false);
  perform set_config('t.t1', v_t1::text, false);
  perform set_config('t.t2', v_t2::text, false);
  perform set_config('t.tools', v_tools::text, false);
  perform set_config('t.act', v_act::text, false);

  assert (select parent_id from public.fc_content_list_curated_decks_editor() where id = v_tools) = v_t2, 'the list carries the parent';
  assert (select count(*) from public.fc_content_list_curated_decks_page()) = 1 and (select card_total from public.fc_content_list_curated_decks_page()) = 4 and (select sub_deck_total from public.fc_content_list_curated_decks_page()) = 4, 'the paged list has the root only, with the whole tree summed';
  assert (public.fc_content_get_curated_deck(v_tools) ->> 'root_id')::uuid = v_root, 'the deck knows its root';
  assert jsonb_array_length(public.fc_content_get_curated_deck(v_tools) -> 'tree') = 5, 'the tree has every node of the root';
  assert (public.fc_content_get_curated_deck(v_t2) -> 'tree' -> 0 ->> 'id')::uuid = v_root, 'the root comes first';

  -- One deck holds cards OR sub-decks.
  perform t.expect_error(format($q$select public.fc_content_save_curated_card(%L, null, '{"first_text":"x","second_text":"y"}')$q$, v_t2), '23514');
  perform t.expect_error(format($q$select public.fc_content_import_curated_cards(%L, '[{"first_text":"x","second_text":"y"}]')$q$, v_root), '23514');
  perform t.expect_error(format($q$select public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Nope', 'Không', '', '00000000-0000-4000-8000-0000000000b1', '{}', %L)$q$, v_t1), '23514');
  perform t.expect_error(format($q$select public.fc_content_move_curated_deck(%L, %L)$q$, v_act, v_t1), '23514');

  -- No cycle: a deck cannot move under itself or its descendant.
  perform t.expect_error(format($q$select public.fc_content_move_curated_deck(%L, %L)$q$, v_root, v_tools), '23514');
  perform t.expect_error(format($q$select public.fc_content_move_curated_deck(%L, %L)$q$, v_t2, v_t2), '23514');
  perform t.expect_error(format($q$select public.fc_content_move_curated_deck(%L, %L)$q$, v_t2, v_act), '23514');
end $$;

-- 2. One life cycle for the whole tree: only the root has a status, the branch follows it.
do $$
declare v_root uuid := current_setting('t.root')::uuid; v_t2 uuid := current_setting('t.t2')::uuid; v_tools uuid := current_setting('t.tools')::uuid;
begin
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'review')$q$, v_t2), '23514');
  perform public.fc_content_set_curated_deck_status(v_root, 'review');
  assert (select count(*) from public.fc_content_list_curated_decks_editor('review')) = 5, 'every deck of the tree is in review';
  -- A tree in review is not edited.
  perform t.expect_error(format($q$select public.fc_content_save_curated_card(%L, null, '{"first_text":"x","second_text":"y"}')$q$, v_tools), '23514');
  perform t.expect_error(format($q$select public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Late', 'Muộn', '', '00000000-0000-4000-8000-0000000000b1', '{}', %L)$q$, v_t2), '23514');
  perform t.expect_error(format($q$select public.fc_content_move_curated_deck(%L, %L)$q$, v_tools, v_root), '23514');
  -- A tree cannot be published straight from the draft.
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'published')$q$, v_t2), '23514');
end $$;
-- An editor cannot touch curated decks at all.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks_editor()$q$, '42501');
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'published')$q$, current_setting('t.root')::uuid), '42501');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare v_root uuid := current_setting('t.root')::uuid;
begin
  perform public.fc_content_set_curated_deck_status(v_root, 'published');
  assert (select count(*) from public.fc_content_list_curated_decks_editor('published')) = 5 and (select min(version) from public.fc_content_list_curated_decks_editor()) = 1, 'the branch takes the status and the version';
end $$;

-- 3. A learner sees one published root, counts every card of the tree, and copies the whole tree.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$
declare v_root uuid := current_setting('t.root')::uuid; v_t2 uuid := current_setting('t.t2')::uuid; v_new uuid;
begin
  assert (select count(*) from public.fc_content_list_curated_decks()) = 1, 'only the root is listed';
  assert (select card_count from public.fc_content_list_curated_decks()) = 4, 'with the cards of the whole tree';
  assert public.fc_content_get_curated_deck_preview(v_t2) is null, 'a sub-deck has no preview of its own';
  assert (public.fc_content_get_curated_deck_preview(v_root) ->> 'card_count')::int = 4 and jsonb_array_length(public.fc_content_get_curated_deck_preview(v_root) -> 'cards') = 4, 'the preview shows cards of the tree';
  perform t.expect_error(format($q$select public.fc_content_clone_curated_deck(%L)$q$, v_t2), '22023');
  v_new := public.fc_content_clone_curated_deck(v_root);
  perform set_config('t.clone', v_new::text, false);
end $$;
reset role;
do $$
declare v_new uuid := current_setting('t.clone')::uuid; v_user constant uuid := '00000000-0000-4000-8000-0000000000a3';
begin
  assert (select count(*) from public.decks where owner_id = v_user) = 5, 'five decks: the whole tree';
  assert (select parent_id from public.decks where id = v_new) is null, 'the copy of the root is a root';
  assert (select count(*) from public.decks where owner_id = v_user and parent_id = v_new) = 2, 'two sub-decks under it';
  assert (select p.first_name from public.decks d join public.decks p on p.id = d.parent_id where d.owner_id = v_user and d.first_name = 'Tools') = 'School', 'a deeper level keeps its parent';
  assert (select count(*) from public.cards where owner_id = v_user) = 4, 'every card is copied';
  assert (select d.first_name from public.cards c join public.decks d on d.id = c.deck_id join public.card_sides s on s.card_id = c.id and s.side = 'first' where s.text = 'pencil') = 'Tools', 'a card stays on its own deck';
  assert not exists (select 1 from public.decks d where d.owner_id = v_user and d.parent_id is not null and exists (select 1 from public.cards c where c.deck_id = d.parent_id)), 'no copied deck holds both cards and sub-decks';
  assert (select count(*) from public.card_progress where owner_id = v_user) = 4, 'every card starts new';
  assert (select count(*) from public.deck_curated_origins where owner_id = v_user) = 1 and (select deck_id from public.deck_curated_origins where owner_id = v_user) = v_new, 'the origin is remembered for the root only';
end $$;

-- 4. Moving: a sub-deck goes to the top and back; the branch follows its new root; deleting removes the branch.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare v_root uuid := current_setting('t.root')::uuid; v_t1 uuid := current_setting('t.t1')::uuid; v_t2 uuid := current_setting('t.t2')::uuid; v_tools uuid := current_setting('t.tools')::uuid;
begin
  perform public.fc_content_set_curated_deck_status(v_root, 'archived');
  perform public.fc_content_set_curated_deck_status(v_root, 'draft');
  perform public.fc_content_move_curated_deck(v_t2, null);
  assert (select parent_id from public.fc_content_list_curated_decks_editor() where id = v_t2) is null, 'moved to the top';
  assert (select count(*) from public.fc_content_list_curated_decks_editor() where status = 'draft') = 5, 'still drafts';
  perform public.fc_content_move_curated_deck(v_t2, v_root);
  assert (public.fc_content_get_curated_deck(v_tools) ->> 'root_id')::uuid = v_root, 'moved back under the root';
  perform t.expect_error(format($q$select public.fc_content_delete_curated_deck(%L)$q$, gen_random_uuid()), '22023');
  perform public.fc_content_delete_curated_deck(v_t2);
  assert not exists (select 1 from public.fc_content_list_curated_decks_editor() where id in (v_t2, v_tools, current_setting('t.act')::uuid)), 'deleting a deck deletes its branch';
  assert (select count(*) from public.fc_content_list_curated_decks_editor()) = 2, 'the root and its other child remain';
  assert (select (after ->> 'decks')::int from public.fc_admin_list_audit_logs(p_action => 'content.deck_deleted') limit 1) = 3, 'the audit counts the decks removed';
end $$;

rollback;
select 'curated-deck-tree: ok' as result;
