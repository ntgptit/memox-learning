-- Deck names are at most 120 characters per side (migration deck_name_length), counted as characters, not bytes.
-- Run by scripts/test-db.sh on a database with every migration applied; psql runs with ON_ERROR_STOP.

begin;

create function pg_temp.expect_error(stmt text, state text) returns void language plpgsql as $$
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
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language')
on conflict (id) do nothing;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'names@example.test');

do $$
declare owner uuid := '00000000-0000-0000-0000-0000000000a1';
begin
  -- 120 characters fit on either side, also when each is several bytes (Korean, 3 bytes in UTF-8).
  insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name, second_name)
  values (gen_random_uuid(), owner, 1, 2, repeat('a', 120), repeat('한', 120));

  perform pg_temp.expect_error(format(
    'insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name) values (gen_random_uuid(), %L, 1, 2, %L)',
    owner, repeat('a', 121)), '23514');
  perform pg_temp.expect_error(format(
    'insert into public.decks (id, owner_id, first_language_id, second_language_id, first_name, second_name) values (gen_random_uuid(), %L, 1, 2, %L, %L)',
    owner, 'ok', repeat('한', 121)), '23514');
  -- A rename over the cap is rejected too.
  perform pg_temp.expect_error(format(
    'update public.decks set first_name = %L where owner_id = %L', repeat('b', 121), owner), '23514');
end $$;

rollback;
select 'deck-name-length: ok';
