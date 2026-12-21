-- Server-side rules of cloning a curated deck (WBS 8.5), run by scripts/test-db.sh.
--   ...a1 admin  ...a2 learner  ...a3 another learner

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
  ('00000000-0000-4000-8000-0000000000a2', 'learner@example.test'),
  ('00000000-0000-4000-8000-0000000000a3', 'other@example.test');
select public.fc_accounts_initialize_account('00000000-0000-4000-8000-0000000000a2');
select public.fc_accounts_initialize_account('00000000-0000-4000-8000-0000000000a3');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000a1', 'admin');
insert into public.content_sources (id, name, url, license) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'https://example.test/team', 'self_authored');

-- An admin publishes a deck of three cards and leaves another as a draft.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare v_pub uuid; v_draft uuid;
begin
  v_pub := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Greetings', 'Chào hỏi', 'Basic greetings', '00000000-0000-4000-8000-0000000000b1', '{}');
  perform public.fc_content_import_curated_cards(v_pub, '[
    {"first_text":"hello","second_text":"xin chào","first_example":"Hello!"},
    {"first_text":"goodbye","second_text":"tạm biệt"},
    {"first_text":"thanks","second_text":"cảm ơn","second_note":"polite"}
  ]');
  perform public.fc_content_set_curated_deck_status(v_pub, 'review');
  perform public.fc_content_set_curated_deck_status(v_pub, 'published');
  v_draft := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Secret draft', 'Bản nháp', '', '00000000-0000-4000-8000-0000000000b1', '{}');
  perform set_config('t.pub', v_pub::text, false);
  perform set_config('t.draft', v_draft::text, false);
end $$;

-- 1. A learner sees only published decks; a draft is invisible and cannot be cloned.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$
declare v_pub uuid := current_setting('t.pub')::uuid; v_draft uuid := current_setting('t.draft')::uuid;
begin
  assert (select count(*) from public.fc_content_list_curated_decks()) = 1, 'only the published deck is listed';
  assert (select card_count from public.fc_content_list_curated_decks()) = 3 and (select source_name from public.fc_content_list_curated_decks()) = 'Our team', 'with its card count and source';
  assert (select my_copies from public.fc_content_list_curated_decks()) = 0 and (select my_latest_version from public.fc_content_list_curated_decks()) is null, 'nothing taken yet';
  assert public.fc_content_get_curated_deck_preview(v_draft) is null, 'a draft has no preview';
  assert jsonb_array_length(public.fc_content_get_curated_deck_preview(v_pub, 2) -> 'cards') = 2 and (public.fc_content_get_curated_deck_preview(v_pub, 2) ->> 'card_count')::int = 3, 'the preview is limited, the total is not';
  assert (public.fc_content_get_curated_deck_preview(v_pub) -> 'cards' -> 0 ->> 'first_text') = 'hello', 'cards come in order';
  perform t.expect_error(format($q$select public.fc_content_clone_curated_deck(%L)$q$, v_draft), '22023');
  perform t.expect_error($q$select * from public.curated_decks$q$, '42501');
  perform t.expect_error($q$select * from public.deck_curated_origins$q$, '42501');
end $$;

-- 2. Cloning makes an independent personal deck with cards, both sides and fresh progress in Box 0.
do $$
declare v_pub uuid := current_setting('t.pub')::uuid; v_new uuid;
begin
  v_new := public.fc_content_clone_curated_deck(v_pub);
  perform set_config('t.clone', v_new::text, false);
  -- Taking it again is allowed (a second, separate copy) even in the same transaction.
  assert public.fc_content_clone_curated_deck(v_pub) <> v_new, 'a second copy is a different deck';
  assert (select my_copies from public.fc_content_list_curated_decks()) = 2, 'two copies are counted';
end $$;
reset role;
do $$
declare v_new uuid := current_setting('t.clone')::uuid; v_user constant uuid := '00000000-0000-4000-8000-0000000000a2';
begin
  assert (select owner_id from public.decks where id = v_new) = v_user, 'the deck belongs to the learner';
  assert (select first_name || '|' || second_name || '|' || author || '|' || note || '|' || link from public.decks where id = v_new) = 'Greetings|Chào hỏi|Our team|Basic greetings|https://example.test/team', 'names, source and description are copied';
  assert (select parent_id from public.decks where id = v_new) is null, 'a root deck';
  assert (select count(*) from public.cards where deck_id = v_new and owner_id = v_user) = 3, 'three cards';
  assert (select count(*) from public.card_sides where owner_id = v_user and card_id in (select id from public.cards where deck_id = v_new)) = 6, 'two sides each';
  assert (select array_agg(s.text order by c.created_at, c.id) from public.cards c join public.card_sides s on s.card_id = c.id and s.side = 'first' where c.deck_id = v_new) = array['hello', 'goodbye', 'thanks'], 'the curated order is kept';
  assert (select s.example from public.card_sides s join public.cards c on c.id = s.card_id where c.deck_id = v_new and s.side = 'first' and s.text = 'hello') = 'Hello!', 'optional fields are copied';
  assert (select count(*) from public.card_progress p join public.cards c on c.id = p.id join public.srs_boxes b on b.id = p.box_id where c.deck_id = v_new and b.position = 0 and p.attempt_count = 0 and p.success_count = 0 and not p.is_excluded) = 3, 'every card starts new in Box 0';
  assert (select count(*) from public.deck_curated_origins where deck_id = v_new and curated_version = 1) = 1, 'the origin and version are remembered';
end $$;

-- 3. The copy is independent: the curated deck is changed, archived and deleted, the copy and its progress stay.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
set local role authenticated;
do $$ declare v_pub uuid := current_setting('t.pub')::uuid;
begin
  perform public.fc_content_set_curated_deck_status(v_pub, 'draft');
  perform public.fc_content_save_curated_card(v_pub, null, '{"first_text":"sorry","second_text":"xin lỗi"}');
  perform public.fc_content_set_curated_deck_status(v_pub, 'review');
  perform public.fc_content_set_curated_deck_status(v_pub, 'published');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  assert (select my_copies from public.fc_content_list_curated_decks()) = 2 and (select version from public.fc_content_list_curated_decks()) = 2 and (select my_latest_version from public.fc_content_list_curated_decks()) = 1, 'a newer version is visible next to the copy''s version';
  assert (select count(*) from public.fc_content_list_my_curated_clones()) = 2, 'the learner lists their copies';
end $$;
reset role;
do $$ declare v_new uuid := current_setting('t.clone')::uuid;
begin
  assert (select count(*) from public.cards where deck_id = v_new) = 3, 'a later edit does not change the copy';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ declare v_pub uuid := current_setting('t.pub')::uuid;
begin
  perform public.fc_content_set_curated_deck_status(v_pub, 'archived');
  perform public.fc_content_set_curated_deck_status(v_pub, 'draft');
  perform public.fc_content_delete_curated_deck(v_pub);
end $$;
reset role;
do $$ declare v_new uuid := current_setting('t.clone')::uuid;
begin
  assert (select count(*) from public.cards where deck_id = v_new) = 3 and exists (select 1 from public.decks where id = v_new), 'deleting the curated deck leaves the copy';
  assert exists (select 1 from public.deck_curated_origins where deck_id = v_new), 'and its origin record';
end $$;

-- 4. Another learner never sees this learner's copies; deleting the copy removes its origin record; signed out reaches nothing.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  assert (select count(*) from public.fc_content_list_my_curated_clones()) = 0, 'another learner has no copies';
end $$;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  perform t.expect_error($q$select * from public.fc_content_list_curated_decks()$q$, '42501');
  perform t.expect_error($q$select public.fc_content_clone_curated_deck(gen_random_uuid())$q$, '42501');
end $$;
reset role;
delete from public.decks where owner_id = '00000000-0000-4000-8000-0000000000a2' and first_name = 'Greetings';
do $$ begin
  assert not exists (select 1 from public.deck_curated_origins), 'deleting the copy removes its origin record';
end $$;

rollback;
select 'curated-clone: ok' as result;
