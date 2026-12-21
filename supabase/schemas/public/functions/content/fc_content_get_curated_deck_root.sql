CREATE OR REPLACE FUNCTION public.fc_content_get_curated_deck_root(p_deck uuid) RETURNS uuid
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  with recursive up(id, parent_id) as (
    select d.id, d.parent_id from public.curated_decks d where d.id = p_deck
    union
    select p.id, p.parent_id from public.curated_decks p join up on p.id = up.parent_id
  )
  select id from up where parent_id is null limit 1;
$$;

REVOKE ALL ON FUNCTION public.fc_content_get_curated_deck_root(p_deck uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_content_get_curated_deck_root(p_deck uuid) is '
domain: content
primary_entity: curated_deck_root
purpose: Get curated deck root
reads: curated_decks
writes: none
access: internal
sync_impact: none
';
