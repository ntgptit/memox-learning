CREATE OR REPLACE FUNCTION public.fc_content_delete_curated_card(p_deck uuid, p_card_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform public.fc_content_assert_curated_author();
  perform public.fc_content_assert_curated_deck_draft(p_deck);
  delete from public.curated_cards where id = p_card_id and deck_id = p_deck;
  if not found then
    raise exception 'unknown card' using errcode = '22023';
  end if;
  update public.curated_decks set updated_at = now() where id = p_deck;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_delete_curated_card(p_deck uuid, p_card_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_delete_curated_card(p_deck uuid, p_card_id uuid) TO authenticated;

comment on function public.fc_content_delete_curated_card(p_deck uuid, p_card_id uuid) is '
domain: content
primary_entity: curated_card
purpose: Delete curated card
reads: curated_cards
writes: curated_cards, curated_decks
access: authenticated
sync_impact: curated_cards, curated_decks
';
