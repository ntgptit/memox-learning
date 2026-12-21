CREATE OR REPLACE FUNCTION public.fc_content_list_curated_decks_editor(p_status text DEFAULT NULL::text) RETURNS TABLE(id uuid, first_language_id smallint, second_language_id smallint, first_name text, second_name text, status text, version integer, source_id uuid, card_count bigint, tag_ids uuid[], updated_at timestamp with time zone, parent_id uuid)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_content_assert_curated_author();
  return query
  select d.id, d.first_language_id, d.second_language_id, d.first_name, d.second_name, d.status, d.version, d.source_id,
    (select count(*) from public.curated_cards c where c.deck_id = d.id),
    coalesce((select array_agg(t.tag_id order by t.tag_id) from public.curated_deck_tags t where t.deck_id = d.id), '{}'::uuid[]),
    d.updated_at, d.parent_id
  from public.curated_decks d
  where p_status is null or d.status = p_status
  order by d.updated_at desc, d.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_list_curated_decks_editor(p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_list_curated_decks_editor(p_status text) TO authenticated;

comment on function public.fc_content_list_curated_decks_editor(p_status text) is '
domain: content
primary_entity: curated_decks_editor
purpose: List curated decks editor
reads: curated_cards, curated_deck_tags, curated_decks
writes: none
access: authenticated
sync_impact: none
';
