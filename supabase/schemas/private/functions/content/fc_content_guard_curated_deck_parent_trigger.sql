CREATE OR REPLACE FUNCTION private.fc_content_guard_curated_deck_parent_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if new.parent_id is null then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('curated_decks.parent_id', 0));
  if exists (
    with recursive chain(id, parent_id) as (
      select d.id, d.parent_id from public.curated_decks as d where d.id = new.parent_id
      union
      select p.id, p.parent_id from public.curated_decks as p join chain as c on p.id = c.parent_id
    )
    select 1 from chain where id = new.id
  ) then
    raise exception 'Curated deck % cannot move under % (parent cycle)', new.id, new.parent_id using errcode = '23514';
  end if;
  if exists (select 1 from public.curated_cards as c where c.deck_id = new.parent_id) then
    raise exception 'Curated deck % has cards, so it cannot hold sub-decks', new.parent_id using errcode = '23514';
  end if;
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_content_guard_curated_deck_parent_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_content_guard_curated_deck_parent_trigger() is '
domain: content
primary_entity: curated_deck_parent
purpose: Trigger: guard curated deck parent
reads: curated_decks, curated_cards
writes: none
access: trigger
sync_impact: none
';
