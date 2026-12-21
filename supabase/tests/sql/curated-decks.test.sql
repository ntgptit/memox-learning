-- Server-side rules of curated decks (WBS 8.3), run by scripts/test-db.sh.
--   ...a1 admin  ...a2 editor (reaches nothing here)  ...a3 learner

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
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a2', 'editor');
insert into public.content_sources (id, name, license, license_note) values
  ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored', null),
  ('00000000-0000-4000-8000-0000000000b2', 'Unclear site', 'unknown', null);

-- 1. A learner reaches nothing.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks_editor()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks_page()$q$, '42501');
  perform t.expect_error($q$select public.fc_content_get_curated_deck(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select * from public.curated_decks$q$, '42501');
  perform t.expect_error($q$select * from public.curated_cards$q$, '42501');
end $$;

-- 2. An editor reaches nothing either: curated decks are the admins' alone.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks_editor()$q$, '42501');
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks_page()$q$, '42501');
  perform t.expect_error($q$select public.fc_content_get_curated_deck(gen_random_uuid())$q$, '42501');
  perform t.expect_error($q$select public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'No', 'Không', '', '00000000-0000-4000-8000-0000000000b1', '{}')$q$, '42501');
  perform t.expect_error($q$select public.fc_content_set_curated_deck_status(gen_random_uuid(), 'review')$q$, '42501');
  perform t.expect_error($q$select public.fc_content_import_curated_cards(gen_random_uuid(), '[{"first_text":"a","second_text":"b"}]')$q$, '42501');
end $$;

-- 3. An admin writes a draft: details, tags, cards in order; both sides needed; a bad source is refused.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_deck uuid;
  v_card uuid;
  v_tag uuid := (select id from public.fc_content_list_content_tags('exam') where slug = 'topik-i');
begin
  perform t.expect_error($q$select public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, '', '', 'd', '00000000-0000-4000-8000-0000000000b1', '{}')$q$, '23514');
  perform t.expect_error($q$select public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Greetings', 'Chào hỏi', 'd', '00000000-0000-4000-8000-0000000000ff', '{}')$q$, '23503');
  v_deck := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, '  Greetings ', 'Chào hỏi', 'Basic greetings', '00000000-0000-4000-8000-0000000000b1', array[v_tag]);
  assert (public.fc_content_get_curated_deck(v_deck) -> 'deck' ->> 'first_name') = 'Greetings', 'the name is trimmed';
  assert (public.fc_content_get_curated_deck(v_deck) -> 'deck' ->> 'status') = 'draft', 'a new deck is a draft';
  assert jsonb_array_length(public.fc_content_get_curated_deck(v_deck) -> 'tag_ids') = 1, 'the tag is kept';
  perform t.expect_error(format($q$select public.fc_content_save_curated_card(%L, null, '{"first_text":"hello","second_text":""}')$q$, v_deck), '23514');
  v_card := public.fc_content_save_curated_card(v_deck, null, '{"first_text":"hello","second_text":"xin chào","first_example":" Hello! "}');
  perform public.fc_content_save_curated_card(v_deck, null, '{"first_text":"goodbye","second_text":"tạm biệt"}');
  assert (select array_agg(c ->> 'first_text' order by (c ->> 'position')::int) from jsonb_array_elements(public.fc_content_get_curated_deck(v_deck) -> 'cards') c) = array['hello', 'goodbye'], 'cards keep their order';
  assert (public.fc_content_get_curated_deck(v_deck) -> 'cards' -> 0 ->> 'first_example') = 'Hello!', 'optional fields are trimmed';
  perform public.fc_content_save_curated_card(v_deck, v_card, '{"first_text":"hi","second_text":"chào"}');
  assert (public.fc_content_get_curated_deck(v_deck) -> 'cards' -> 0 ->> 'first_text') = 'hi', 'a card is edited in place';
  assert (select card_count from public.fc_content_list_curated_decks_editor() where id = v_deck) = 2, 'the list counts cards';
  perform t.expect_error(format($q$select public.fc_content_save_curated_card(%L, gen_random_uuid(), '{"first_text":"a","second_text":"b"}')$q$, v_deck), '22023');
  perform public.fc_content_delete_curated_card(v_deck, v_card);
  assert (select card_count from public.fc_content_list_curated_decks_editor() where id = v_deck) = 1, 'a card is deleted';
  -- The paged list of top decks (admin table): the tree's cards and sub-decks, a total on every row, whitelisted sort and status.
  assert (select card_total from public.fc_content_list_curated_decks_page() where id = v_deck) = 1 and (select sub_deck_total from public.fc_content_list_curated_decks_page() where id = v_deck) = 0, 'the page sums the tree';
  assert (select max(total) from public.fc_content_list_curated_decks_page(p_limit => 1)) = (select count(*) from public.fc_content_list_curated_decks_page()), 'total of the whole set';
  assert (select count(*) from public.fc_content_list_curated_decks_page(p_search => 'greet')) = 1 and (select count(*) from public.fc_content_list_curated_decks_page(p_search => '%')) = 0, 'search by name, wildcards literal';
  assert (select count(*) from public.fc_content_list_curated_decks_page(p_status => 'published')) = 0, 'status filter';
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks_page(p_sort => 'id_asc')$q$, '22023');
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks_page(p_status => 'all')$q$, '22023');
  perform set_config('t.deck', v_deck::text, false);
end $$;

-- 4. Life cycle: a draft goes to review first; it cannot be published or archived straight from the draft; a deck in review is not edited.
do $$
declare v_deck uuid := current_setting('t.deck')::uuid;
begin
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'published')$q$, v_deck), '23514');
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'archived')$q$, v_deck), '23514');
  perform public.fc_content_set_curated_deck_status(v_deck, 'review');
  perform t.expect_error(format($q$select public.fc_content_save_curated_card(%L, null, '{"first_text":"x","second_text":"y"}')$q$, v_deck), '23514');
  perform t.expect_error(format($q$select public.fc_content_save_curated_deck(%L, 1::smallint, 2::smallint, 'x', 'y', '', '00000000-0000-4000-8000-0000000000b1', '{}')$q$, v_deck), '23514');
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'archived')$q$, v_deck), '23514');
  perform t.expect_error(format($q$select public.fc_content_delete_curated_deck(%L)$q$, v_deck), '23514');
  perform public.fc_content_set_curated_deck_status(v_deck, 'draft');
  perform public.fc_content_set_curated_deck_status(v_deck, 'review');
end $$;

-- 5. An admin approves (publishes) (a card present; the licence of the source is not looked at), the version rises, republishing needs a reopen; then archive.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_deck uuid := current_setting('t.deck')::uuid;
  v_empty uuid;
  v_unclear uuid;
begin
  v_empty := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Empty', 'Rỗng', '', '00000000-0000-4000-8000-0000000000b1', '{}');
  perform public.fc_content_set_curated_deck_status(v_empty, 'review');
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'published')$q$, v_empty), '23514');
  v_unclear := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Unclear', 'Chưa rõ', '', '00000000-0000-4000-8000-0000000000b2', '{}');
  perform public.fc_content_save_curated_card(v_unclear, null, '{"first_text":"a","second_text":"b"}');
  perform public.fc_content_set_curated_deck_status(v_unclear, 'review');
  -- A source of unknown licence no longer blocks publishing (every resource is public content).
  perform public.fc_content_set_curated_deck_status(v_unclear, 'published');
  assert (select status from public.fc_content_list_curated_decks_editor() where id = v_unclear) = 'published', 'a deck of an unknown-licence source publishes';

  perform public.fc_content_set_curated_deck_status(v_deck, 'published');
  assert (select version from public.fc_content_list_curated_decks_editor() where id = v_deck) = 1, 'the first publish is version 1';
  perform public.fc_content_set_curated_deck_status(v_deck, 'published');
  assert (select version from public.fc_content_list_curated_decks_editor() where id = v_deck) = 1, 'publishing again does nothing';
  perform t.expect_error(format($q$select public.fc_content_save_curated_card(%L, null, '{"first_text":"x","second_text":"y"}')$q$, v_deck), '23514');
  perform t.expect_error(format($q$select public.fc_content_delete_curated_deck(%L)$q$, v_deck), '23514');
  perform public.fc_content_set_curated_deck_status(v_deck, 'draft');
  perform public.fc_content_save_curated_card(v_deck, null, '{"first_text":"thanks","second_text":"cảm ơn"}');
  perform public.fc_content_set_curated_deck_status(v_deck, 'review');
  perform public.fc_content_set_curated_deck_status(v_deck, 'published');
  assert (select version from public.fc_content_list_curated_decks_editor() where id = v_deck) = 2, 'republishing after an edit raises the version';
  perform public.fc_content_set_curated_deck_status(v_deck, 'archived');
  perform t.expect_error(format($q$select public.fc_content_set_curated_deck_status(%L, 'published')$q$, v_deck), '23514');
  perform public.fc_content_set_curated_deck_status(v_deck, 'draft');
  perform t.expect_error(format($q$select public.fc_content_delete_curated_deck(%L)$q$, v_empty), '23514');
  perform public.fc_content_set_curated_deck_status(v_empty, 'draft');
  perform public.fc_content_delete_curated_deck(v_empty);
  assert not exists (select 1 from public.fc_content_list_curated_decks_editor() where id = v_empty), 'a draft is deleted by an admin';
  assert (select count(*) from public.fc_content_list_curated_decks_editor('draft')) = 1 and (select count(*) from public.fc_content_list_curated_decks_editor('published')) = 1, 'filter by status';
end $$;

-- 6. Every deck-level step is in the audit log, with who did it.
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.deck_created')) = 3, 'created';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.deck_status_changed')) >= 9, 'status changes';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.deck_deleted')) = 1, 'deleted';
  assert (select actor_email from public.fc_admin_list_audit_logs(p_action => 'content.deck_created') order by id limit 1) = 'admin@example.test', 'by whom';
end $$;

rollback;
select 'curated-decks: ok' as result;
