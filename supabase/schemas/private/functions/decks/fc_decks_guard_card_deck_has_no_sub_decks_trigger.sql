CREATE OR REPLACE FUNCTION private.fc_decks_guard_card_deck_has_no_sub_decks_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  perform pg_advisory_xact_lock(hashtextextended('decks.parent_id:' || new.owner_id::text, 0));

  if exists (select 1 from public.decks as d where d.parent_id = new.deck_id) then
    raise exception 'Deck % has sub-decks, so it cannot hold cards', new.deck_id
      using errcode = '23514';
  end if;

  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_decks_guard_card_deck_has_no_sub_decks_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_decks_guard_card_deck_has_no_sub_decks_trigger() is '
domain: decks
primary_entity: card_deck_has_no_sub_decks
purpose: Trigger: guard card deck has no sub decks
reads: decks
writes: none
access: trigger
sync_impact: none
';
