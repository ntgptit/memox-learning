CREATE OR REPLACE FUNCTION public.fc_content_list_curated_decks() RETURNS TABLE(id uuid, first_language_id smallint, second_language_id smallint, first_name text, second_name text, description text, version integer, card_count bigint, source_name text, tags jsonb, my_copies bigint, my_latest_version integer, published_at timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_accounts_assert_signed_in();
  return query
  select d.id, d.first_language_id, d.second_language_id, d.first_name, d.second_name, d.description, d.version,
    (select count(*) from public.curated_cards c join public.fc_content_get_curated_deck_tree(d.id) n on n.id = c.deck_id),
    s.name,
    coalesce((select jsonb_agg(jsonb_build_object('kind', t.kind, 'name', t.name) order by t.kind, t.sort_order)
              from public.curated_deck_tags x join public.content_tags t on t.id = x.tag_id where x.deck_id = d.id and t.archived_at is null), '[]'::jsonb),
    (select count(*) from public.deck_curated_origins o where o.owner_id = (select auth.uid()) and o.curated_deck_id = d.id),
    (select max(o.curated_version) from public.deck_curated_origins o where o.owner_id = (select auth.uid()) and o.curated_deck_id = d.id),
    d.published_at
  from public.curated_decks d
  join public.content_sources s on s.id = d.source_id
  where d.status = 'published' and d.parent_id is null
  order by d.published_at desc, d.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_curated_decks() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_curated_decks() TO authenticated;

comment on function public.fc_content_list_curated_decks() is '
domain: content
primary_entity: curated_decks
purpose: List curated decks
reads: curated_cards, curated_deck_tags, content_tags, deck_curated_origins, curated_decks, content_sources
writes: none
access: authenticated
sync_impact: none
';
