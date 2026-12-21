-- Server-side rules of the curated deck import (WBS 8.4), run by scripts/test-db.sh.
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
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'), ('00000000-0000-4000-8000-0000000000a2', 'editor');
insert into public.content_sources (id, name, license) values ('00000000-0000-4000-8000-0000000000b1', 'Our team', 'self_authored');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a3', true);
do $$ begin
  perform t.expect_error($q$select public.fc_content_import_curated_cards(gen_random_uuid(), '[{"first_text":"a","second_text":"b"}]')$q$, '42501');
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare
  v_deck uuid := public.fc_content_save_curated_deck(null, 1::smallint, 2::smallint, 'Imported', 'Nhập', '', '00000000-0000-4000-8000-0000000000b1', '{}');
begin
  perform public.fc_content_save_curated_card(v_deck, null, '{"first_text":"existing","second_text":"có sẵn"}');
  -- Good rows are appended after the existing card, in file order, with optional fields trimmed.
  assert public.fc_content_import_curated_cards(v_deck, '[
    {"first_text":"hello","second_text":"xin chào","first_example":" Hello! "},
    {"first_text":"goodbye","second_text":"tạm biệt","second_note":"informal"}
  ]') = 2, 'two cards imported';
  assert (select array_agg(c ->> 'first_text' order by (c ->> 'position')::int) from jsonb_array_elements(public.fc_content_get_curated_deck(v_deck) -> 'cards') c) = array['existing', 'hello', 'goodbye'], 'appended in order';
  assert (public.fc_content_get_curated_deck(v_deck) -> 'cards' -> 1 ->> 'first_example') = 'Hello!', 'optional fields are trimmed';
  assert (public.fc_content_get_curated_deck(v_deck) -> 'cards' -> 2 ->> 'position')::int = 3, 'positions continue';

  -- All or nothing: one bad card (no text on a side) rolls the whole import back.
  perform t.expect_error(format($q$select public.fc_content_import_curated_cards(%L, '[{"first_text":"ok","second_text":"ok"},{"first_text":"bad","second_text":""}]')$q$, v_deck), '23514');
  assert jsonb_array_length(public.fc_content_get_curated_deck(v_deck) -> 'cards') = 3, 'nothing was added by the failed import';
  perform t.expect_error(format($q$select public.fc_content_import_curated_cards(%L, '[]')$q$, v_deck), '22023');
  perform t.expect_error(format($q$select public.fc_content_import_curated_cards(%L, '{"first_text":"a"}')$q$, v_deck), '22023');
  perform t.expect_error(format($q$select public.fc_content_import_curated_cards(%L, null)$q$, v_deck), '22023');

  -- The limit: a deck holds at most 5000 cards.
  perform t.expect_error(format($q$select public.fc_content_import_curated_cards(%L, (select jsonb_agg(jsonb_build_object('first_text', 'w' || g, 'second_text', 'v' || g)) from generate_series(1, 5000) g))$q$, v_deck), '23514');
  assert public.fc_content_import_curated_cards(v_deck, (select jsonb_agg(jsonb_build_object('first_text', 'w' || g, 'second_text', 'v' || g)) from generate_series(1, 4997) g)) = 4997, '4997 more fit exactly';

  -- Only a draft takes an import.
  perform public.fc_content_set_curated_deck_status(v_deck, 'review');
  perform t.expect_error(format($q$select public.fc_content_import_curated_cards(%L, '[{"first_text":"a","second_text":"b"}]')$q$, v_deck), '23514');
  perform t.expect_error($q$select public.fc_content_import_curated_cards(gen_random_uuid(), '[{"first_text":"a","second_text":"b"}]')$q$, '22023');
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'content.deck_imported')) = 2, 'each import is audited';
  assert (select after ->> 'cards' from public.fc_admin_list_audit_logs(p_action => 'content.deck_imported') order by id limit 1) = '2', 'with the number of cards';
end $$;

rollback;
select 'curated-import: ok' as result;
