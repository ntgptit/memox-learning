CREATE OR REPLACE FUNCTION public.fc_content_get_curated_deck_preview(p_id uuid, p_limit integer DEFAULT 30) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_deck public.curated_decks;
begin
  perform public.fc_accounts_assert_signed_in();
  select * into v_deck from public.curated_decks where id = p_id and status = 'published' and parent_id is null;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_deck.id, 'first_language_id', v_deck.first_language_id, 'second_language_id', v_deck.second_language_id,
    'first_name', v_deck.first_name, 'second_name', v_deck.second_name, 'description', v_deck.description, 'version', v_deck.version,
    'source_name', (select name from public.content_sources where id = v_deck.source_id),
    'card_count', (select count(*) from public.curated_cards c join public.fc_content_get_curated_deck_tree(p_id) n on n.id = c.deck_id),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
        'first_text', x.first_text, 'first_transcription', x.first_transcription, 'first_example', x.first_example,
        'second_text', x.second_text, 'second_transcription', x.second_transcription, 'second_example', x.second_example
      ) order by x.ord, x.position)
      from (
        select c.*, n.ord
        from public.curated_cards c join public.fc_content_get_curated_deck_tree(p_id) n on n.id = c.deck_id
        order by n.ord, c.position
        limit least(greatest(coalesce(p_limit, 30), 1), 100)
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_get_curated_deck_preview(p_id uuid, p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_get_curated_deck_preview(p_id uuid, p_limit integer) TO authenticated;

comment on function public.fc_content_get_curated_deck_preview(p_id uuid, p_limit integer) is '
domain: content
primary_entity: curated_deck_preview
purpose: Get curated deck preview
reads: curated_decks, content_sources, curated_cards
writes: none
access: authenticated
sync_impact: none
';
