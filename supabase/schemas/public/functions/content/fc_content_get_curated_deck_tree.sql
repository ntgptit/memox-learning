CREATE OR REPLACE FUNCTION public.fc_content_get_curated_deck_tree(p_root uuid) RETURNS TABLE(id uuid, parent_id uuid, depth integer, ord bigint)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  with recursive down(id, parent_id, depth) as (
    select d.id, d.parent_id, 0 from public.curated_decks d where d.id = p_root
    union
    select c.id, c.parent_id, down.depth + 1 from public.curated_decks c join down on c.parent_id = down.id
  )
  select down.id, down.parent_id, down.depth, row_number() over (order by down.depth, d.created_at, d.id)
  from down join public.curated_decks d on d.id = down.id;
$$;

REVOKE ALL ON FUNCTION public.fc_content_get_curated_deck_tree(p_root uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_content_get_curated_deck_tree(p_root uuid) is '
domain: content
primary_entity: curated_deck_tree
purpose: Get curated deck tree
reads: curated_decks
writes: none
access: internal
sync_impact: none
';
