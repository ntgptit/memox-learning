CREATE OR REPLACE FUNCTION private.fc_decks_guard_deck_parent_has_no_cards_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if new.parent_id is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('decks.parent_id:' || new.owner_id::text, 0));

  if exists (select 1 from public.cards as c where c.deck_id = new.parent_id) then
    raise exception 'Deck % has cards, so it cannot hold sub-decks', new.parent_id
      using errcode = '23514';
  end if;

  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_decks_guard_deck_parent_has_no_cards_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_decks_guard_deck_parent_has_no_cards_trigger() is '
domain: decks
primary_entity: deck_parent_has_no_cards
purpose: Trigger: guard deck parent has no cards
reads: cards
writes: none
access: trigger
sync_impact: none
';
