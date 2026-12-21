-- Server-side rules of the deck tree, run by scripts/test-db.sh on a database with every migration applied.
-- Each block raises on the first failed expectation (psql runs with ON_ERROR_STOP).
--
-- The shared tree of the hierarchy regression tests (apps/web: study-scope-consistency.test.ts):
--   A ├ B ├ C └ D └ E
--     │   └ F └ G
--     └ H
--   X (apart)
-- Cards sit in the leaves only: a deck holds cards or sub-decks, not both (BUSINESS_RULES §6b).

begin;

-- A stable id per label.
create function pg_temp.id_of(label text) returns uuid language sql immutable as $$
  select md5(label)::uuid
$$;

-- Runs `stmt` and checks it fails with SQLSTATE `state`; the failed statement is rolled back to a savepoint.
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

create function pg_temp.mk(label text, parent text) returns void language plpgsql as $$
begin
  insert into public.decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name)
  values (pg_temp.id_of(label), pg_temp.id_of('#'), case when parent is null then null else pg_temp.id_of(parent) end, 1, 2, label);
end;
$$;

insert into public.languages (id, code, name, native_name, sort_group, importance, text_direction, kind)
values (1, 'en', 'English', 'English', 1, 1, 'ltr', 'language'), (2, 'vi', 'Vietnamese', 'Tiếng Việt', 1, 1, 'ltr', 'language')
on conflict (id) do nothing;
insert into auth.users (id, email) values (pg_temp.id_of('#'), 'owner@example.test');
select pg_temp.mk('A', null); select pg_temp.mk('B', 'A'); select pg_temp.mk('C', 'B'); select pg_temp.mk('D', 'C'); select pg_temp.mk('E', 'D');
select pg_temp.mk('F', 'B'); select pg_temp.mk('G', 'F'); select pg_temp.mk('H', 'A'); select pg_temp.mk('X', null);

do $$ begin
  assert (select count(*) from public.decks) = 9, 'the five-level tree is stored';
end $$;

-- 1. Parent cycles are rejected, however long (SQLSTATE 23514, which the client treats as a permanent upload error).
do $$ begin
  perform pg_temp.expect_error(format('update public.decks set parent_id = %L where id = %L', pg_temp.id_of('E'), pg_temp.id_of('A')), '23514'); -- A under its own descendant
  perform pg_temp.expect_error(format('update public.decks set parent_id = %L where id = %L', pg_temp.id_of('G'), pg_temp.id_of('B')), '23514'); -- B under G, in another branch of its subtree
  perform pg_temp.expect_error(format('update public.decks set parent_id = %L where id = %L', pg_temp.id_of('A'), pg_temp.id_of('A')), '23514'); -- itself
  -- A move that is not a cycle still works: F (with G) goes under H.
  update public.decks set parent_id = pg_temp.id_of('H') where id = pg_temp.id_of('F');
  assert (select parent_id from public.decks where id = pg_temp.id_of('F')) = pg_temp.id_of('H'), 'a valid move is applied';
  update public.decks set parent_id = pg_temp.id_of('B') where id = pg_temp.id_of('F'); -- put it back
end $$;

-- 2. A chain far deeper than the client's 64-level walk is accepted, and still cannot be closed into a loop.
do $$
declare
  previous uuid := null;
  current uuid;
  first_id uuid;
  i int;
begin
  for i in 0..70 loop
    current := gen_random_uuid();
    if i = 0 then first_id := current; end if;
    insert into public.decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name)
    values (current, pg_temp.id_of('#'), previous, 1, 2, 'chain-' || i);
    previous := current;
  end loop;
  assert (select count(*) from public.decks where first_name like 'chain-%') = 71, 'a 71-level chain is accepted by the server';
  perform pg_temp.expect_error(format('update public.decks set parent_id = %L where id = %L', previous, first_id), '23514');
end $$;

-- 3. A deck holds cards or sub-decks, never both.
create function pg_temp.card(deck text) returns void language plpgsql as $$
begin
  insert into public.cards (id, owner_id, deck_id) values (gen_random_uuid(), pg_temp.id_of('#'), pg_temp.id_of(deck));
end;
$$;
do $$ begin
  perform pg_temp.card('E');                                      -- a leaf takes cards
  perform pg_temp.card('G');
  perform pg_temp.card('H');
  perform pg_temp.expect_error($q$select pg_temp.card('A')$q$, '23514');       -- A has sub-decks
  perform pg_temp.expect_error($q$select pg_temp.card('B')$q$, '23514');
  perform pg_temp.expect_error($q$select pg_temp.mk('E1', 'E')$q$, '23514');   -- E has cards
  perform pg_temp.expect_error(format('update public.decks set parent_id = %L where id = %L', pg_temp.id_of('E'), pg_temp.id_of('X')), '23514'); -- moving X under E
  perform pg_temp.expect_error(format('update public.cards set deck_id = %L where deck_id = %L', pg_temp.id_of('A'), pg_temp.id_of('E')), '23514'); -- moving E's cards into A
  -- Rows that were mixed before the rule stay editable: only the change that creates the mix is checked.
  alter table public.decks disable trigger decks_parent_has_no_cards_insert;
  perform pg_temp.mk('legacy', 'E');
  alter table public.decks enable trigger decks_parent_has_no_cards_insert;
  update public.decks set note = 'edited' where id = pg_temp.id_of('legacy');
end $$;

-- 4. There are no orphans on the server: a parent must exist and belong to the same owner; deleting a deck takes its whole branch and cards.
do $$ begin
  perform pg_temp.expect_error(format('insert into public.decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name) values (gen_random_uuid(), %L, gen_random_uuid(), 1, 2, %L)', pg_temp.id_of('#'), 'orphan'), '23503');
  insert into auth.users (id, email) values (pg_temp.id_of('$'), 'other@example.test');
  perform pg_temp.expect_error(format('insert into public.decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name) values (gen_random_uuid(), %L, %L, 1, 2, %L)', pg_temp.id_of('$'), pg_temp.id_of('A'), 'foreign'), '23503');
end $$;
do $$
declare cards_before int; cards_after int;
begin
  select count(*) into cards_before from public.cards;
  delete from public.decks where id = pg_temp.id_of('B');      -- B, C, D, E, F, G go with it
  select count(*) into cards_after from public.cards;
  assert not exists (select 1 from public.decks where id in (select pg_temp.id_of(l) from unnest(array['B','C','D','E','F','G']) as l)), 'the whole branch of B is deleted';
  assert exists (select 1 from public.decks where id = pg_temp.id_of('H')) and exists (select 1 from public.decks where id = pg_temp.id_of('A')), 'its sibling and parent stay';
  assert cards_after = cards_before - 2, 'the cards of E and G go with their decks, H keeps its own';
end $$;

rollback;
select 'deck-hierarchy: ok' as result;
