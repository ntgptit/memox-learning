begin;

create function pg_temp.id(label text) returns uuid language sql immutable as $$ select md5(label)::uuid $$;
create function pg_temp.expect_error(stmt text, expected text) returns void language plpgsql as $$
declare actual text;
begin
  begin execute stmt; exception when others then actual := sqlstate; end;
  if actual is distinct from expected then
    raise exception 'expected %, got %: %', expected, coalesce(actual, 'success'), stmt;
  end if;
end $$;

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Vietnamese', 1, 1, 'ltr', 'language') on conflict (id) do nothing;
insert into auth.users (id, email) values (pg_temp.id('a'), 'guards-a@example.test'), (pg_temp.id('b'), 'guards-b@example.test');
insert into public.study_games (id, code, sort_order, is_real_game) values (1, 'review', 1, true) on conflict do nothing;
insert into public.srs_box_groups (id, owner_id) values (pg_temp.id('group'), pg_temp.id('a'));
insert into public.srs_boxes (id, owner_id, group_id, position, review_interval_ms) values
  (pg_temp.id('box0'), pg_temp.id('a'), pg_temp.id('group'), 0, 0),
  (pg_temp.id('box1'), pg_temp.id('a'), pg_temp.id('group'), 1, 86400000),
  (pg_temp.id('box2'), pg_temp.id('a'), pg_temp.id('group'), 2, 172800000);
insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name) values (pg_temp.id('deck'), pg_temp.id('a'), 1, 2, 'Deck');
insert into public.cards (id, owner_id, deck_id) values (pg_temp.id('card'), pg_temp.id('a'), pg_temp.id('deck'));
insert into public.card_progress (id, owner_id, box_id) values (pg_temp.id('card'), pg_temp.id('a'), pg_temp.id('box1'));
insert into public.card_completed_games (id, owner_id, card_id, game_id) values (pg_temp.id('completed'), pg_temp.id('a'), pg_temp.id('card'), 1);
insert into public.card_check_marks (id, owner_id, card_id, source) values (pg_temp.id('mark'), pg_temp.id('a'), pg_temp.id('card'), 'check');
insert into public.study_days (id, owner_id, day, device_id) values (pg_temp.id('day'), pg_temp.id('a'), '2026-01-01', 'device');
insert into public.study_sessions (id, owner_id, study_mode, state) values (pg_temp.id('session'), pg_temp.id('a'), 'test', '{}');

update public.card_progress set attempt_count = 1, success_count = 1 where id = pg_temp.id('card');
update public.card_progress set attempt_count = 2, success_count = 2, box_id = pg_temp.id('box2') where id = pg_temp.id('card');
select pg_temp.expect_error(format('update public.card_progress set attempt_count = 1 where id = %L', pg_temp.id('card')), '23514');
select pg_temp.expect_error(format('update public.card_progress set success_count = 1, box_id = %L where id = %L', pg_temp.id('box1'), pg_temp.id('card')), '23514');
update public.card_progress set attempt_count = 0, success_count = 0, box_id = pg_temp.id('box0') where id = pg_temp.id('card');
do $$ begin
  assert (select attempt_count = 0 and success_count = 0 and box_id = pg_temp.id('box0') from public.card_progress where id = pg_temp.id('card'));
end $$;

do $$
declare p int; ms bigint; act text;
begin
  for p, ms, act in select * from (values (0, 1::bigint, 'move_to_first_box'), (100, 1, 'move_to_first_box'), (1, 59999, 'move_to_first_box'), (7, 20736000001, 'move_to_first_box'), (8, 0, 'move_to_first_box'), (3, 60000, 'invalid')) v loop
    perform pg_temp.expect_error(format('insert into public.srs_boxes (id, owner_id, group_id, position, review_interval_ms, wrong_answer_action) values (gen_random_uuid(), %L, %L, %s, %s, %L)', pg_temp.id('a'), pg_temp.id('group'), p, ms, act), '23514');
  end loop;
end $$;
select pg_temp.expect_error(format('insert into public.card_completed_games (id, owner_id, card_id, game_id) values (gen_random_uuid(), %L, %L, 1)', pg_temp.id('a'), pg_temp.id('card')), '23505');
select pg_temp.expect_error(format('insert into public.card_check_marks (id, owner_id, card_id, source) values (gen_random_uuid(), %L, %L, %L)', pg_temp.id('a'), pg_temp.id('card'), 'check'), '23505');
select pg_temp.expect_error(format('insert into public.study_days (id, owner_id, day, device_id) values (gen_random_uuid(), %L, %L, %L)', pg_temp.id('a'), '2026-01-01', 'device'), '23505');

-- The local harness has no Supabase default table grants; grant DML transactionally to isolate RLS policies.
grant select, insert, update, delete on public.srs_boxes, public.card_progress, public.card_completed_games, public.card_check_marks, public.study_days, public.study_sessions to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.id('a')::text, true);
do $$
declare tbl text; n int;
begin
  foreach tbl in array array['srs_boxes', 'card_progress', 'card_completed_games', 'card_check_marks', 'study_days', 'study_sessions'] loop
    execute format('select count(*) from public.%I where owner_id = %L', tbl, pg_temp.id('a')) into n;
    assert n > 0, format('%s hid its owner rows', tbl);
  end loop;
end $$;
select set_config('request.jwt.claim.sub', pg_temp.id('b')::text, true);
do $$
declare tbl text; affected int; n int;
begin
  foreach tbl in array array['srs_boxes', 'card_progress', 'card_completed_games', 'card_check_marks', 'study_days', 'study_sessions'] loop
    execute format('select count(*) from public.%I where owner_id = %L', tbl, pg_temp.id('a')) into n;
    assert n = 0, format('%s exposed another owner', tbl);
    execute format('update public.%I set updated_at = now() where owner_id = %L', tbl, pg_temp.id('a'));
    get diagnostics affected = row_count;
    assert affected = 0, format('%s updated another owner', tbl);
    execute format('delete from public.%I where owner_id = %L', tbl, pg_temp.id('a'));
    get diagnostics affected = row_count;
    assert affected = 0, format('%s deleted another owner', tbl);
  end loop;
  perform pg_temp.expect_error(format('insert into public.srs_boxes (id, owner_id, group_id, position, review_interval_ms) values (gen_random_uuid(), %L, %L, 3, 60000)', pg_temp.id('a'), pg_temp.id('group')), '42501');
  perform pg_temp.expect_error(format('insert into public.card_progress (id, owner_id) values (%L, %L)', pg_temp.id('card'), pg_temp.id('a')), '42501');
  perform pg_temp.expect_error(format('insert into public.card_completed_games (id, owner_id, card_id, game_id) values (gen_random_uuid(), %L, %L, 1)', pg_temp.id('a'), pg_temp.id('card')), '42501');
  perform pg_temp.expect_error(format('insert into public.card_check_marks (id, owner_id, card_id, source) values (gen_random_uuid(), %L, %L, %L)', pg_temp.id('a'), pg_temp.id('card'), 'check'), '42501');
  perform pg_temp.expect_error(format('insert into public.study_days (id, owner_id, day, device_id) values (gen_random_uuid(), %L, %L, %L)', pg_temp.id('a'), '2026-01-02', 'device'), '42501');
  perform pg_temp.expect_error(format('insert into public.study_sessions (id, owner_id, study_mode, state) values (gen_random_uuid(), %L, %L, %L)', pg_temp.id('a'), 'test', '{}'), '42501');
end $$;
reset role;
rollback;
select 'study-tables-guards-and-rls: ok' as result;

