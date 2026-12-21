CREATE OR REPLACE FUNCTION private.fc_decks_guard_deck_parent_cycle_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if new.parent_id is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('decks.parent_id:' || new.owner_id::text, 0));

  -- Walk up from the new parent. UNION (not UNION ALL) drops rows already seen, so the walk
  -- ends even on bad data that already loops, and no depth cap can let a long cycle through.
  if exists (
    with recursive chain(id, parent_id) as (
      select d.id, d.parent_id from public.decks as d where d.id = new.parent_id
      union
      select p.id, p.parent_id
      from public.decks as p
      join chain as c on p.id = c.parent_id
    )
    select 1 from chain where id = new.id
  ) then
    raise exception 'Deck % cannot move under % (parent cycle)', new.id, new.parent_id
      using errcode = '23514';
  end if;

  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_decks_guard_deck_parent_cycle_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_decks_guard_deck_parent_cycle_trigger() is '
domain: decks
primary_entity: deck_parent_cycle
purpose: Trigger: guard deck parent cycle
reads: decks
writes: none
access: trigger
sync_impact: none
';
