CREATE OR REPLACE FUNCTION public.fc_content_import_curated_cards(p_deck uuid, p_cards jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_count integer;
  v_start integer;
begin
  perform public.fc_content_assert_curated_author();
  perform public.fc_content_assert_curated_deck_draft(p_deck);
  if p_cards is null or jsonb_typeof(p_cards) <> 'array' then
    raise exception 'cards must be an array' using errcode = '22023';
  end if;
  v_count := jsonb_array_length(p_cards);
  if v_count = 0 then
    raise exception 'nothing to import' using errcode = '22023';
  end if;
  if v_count + (select count(*) from public.curated_cards where deck_id = p_deck) > 5000 then
    raise exception 'a deck holds at most 5000 cards' using errcode = '23514';
  end if;
  v_start := coalesce((select max(position) from public.curated_cards where deck_id = p_deck), 0);
  -- A card without text on a side, or over a length limit, fails its table check and the whole import is rolled back.
  insert into public.curated_cards (
    deck_id, position, first_text, first_transcription, first_example, first_note,
    second_text, second_transcription, second_example, second_note
  )
  select
    p_deck, v_start + c.ordinality::integer,
    coalesce(c.card ->> 'first_text', ''), nullif(btrim(c.card ->> 'first_transcription'), ''), nullif(btrim(c.card ->> 'first_example'), ''), nullif(btrim(c.card ->> 'first_note'), ''),
    coalesce(c.card ->> 'second_text', ''), nullif(btrim(c.card ->> 'second_transcription'), ''), nullif(btrim(c.card ->> 'second_example'), ''), nullif(btrim(c.card ->> 'second_note'), '')
  from jsonb_array_elements(p_cards) with ordinality as c(card, ordinality);
  update public.curated_decks set updated_at = now() where id = p_deck;
  perform public.fc_admin_write_audit('content.deck_imported', 'curated_deck', p_deck::text, null, jsonb_build_object('cards', v_count));
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_import_curated_cards(p_deck uuid, p_cards jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_import_curated_cards(p_deck uuid, p_cards jsonb) TO authenticated;

comment on function public.fc_content_import_curated_cards(p_deck uuid, p_cards jsonb) is '
domain: content
primary_entity: curated_cards
purpose: Import curated cards
reads: curated_cards
writes: curated_decks
access: authenticated
sync_impact: curated_decks
';
