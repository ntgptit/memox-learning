CREATE OR REPLACE FUNCTION public.fc_content_get_curated_deck(p_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_deck public.curated_decks;
  v_root uuid;
begin
  perform public.fc_content_assert_curated_author();
  select * into v_deck from public.curated_decks where id = p_id;
  if not found then
    return null;
  end if;
  v_root := public.fc_content_get_curated_deck_root(p_id);
  return jsonb_build_object(
    'deck', to_jsonb(v_deck),
    'cards', coalesce((select jsonb_agg(to_jsonb(c) order by c.position) from public.curated_cards c where c.deck_id = p_id), '[]'::jsonb),
    'tag_ids', coalesce((select jsonb_agg(t.tag_id order by t.tag_id) from public.curated_deck_tags t where t.deck_id = p_id), '[]'::jsonb),
    'root_id', v_root,
    'tree', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'parent_id', n.parent_id, 'first_name', d.first_name, 'second_name', d.second_name,
        'card_count', (select count(*) from public.curated_cards c where c.deck_id = n.id)
      ) order by n.ord)
      from public.fc_content_get_curated_deck_tree(v_root) n join public.curated_decks d on d.id = n.id
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_get_curated_deck(p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_get_curated_deck(p_id uuid) TO authenticated;

comment on function public.fc_content_get_curated_deck(p_id uuid) is '
domain: content
primary_entity: curated_deck
purpose: Get curated deck
reads: curated_decks, curated_cards, curated_deck_tags
writes: none
access: authenticated
sync_impact: none
';
