CREATE OR REPLACE FUNCTION public.fc_content_save_curated_card(p_deck uuid, p_card_id uuid, p_fields jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := p_card_id;
begin
  perform public.fc_content_assert_curated_author();
  perform public.fc_content_assert_curated_deck_draft(p_deck);
  if p_card_id is null then
    insert into public.curated_cards (
      deck_id, position, part_of_speech_id, first_text, first_transcription, first_example, first_note,
      second_text, second_transcription, second_example, second_note
    )
    values (
      p_deck,
      coalesce((select max(position) from public.curated_cards where deck_id = p_deck), 0) + 1,
      nullif(p_fields ->> 'part_of_speech_id', '')::smallint,
      coalesce(p_fields ->> 'first_text', ''), nullif(btrim(p_fields ->> 'first_transcription'), ''), nullif(btrim(p_fields ->> 'first_example'), ''), nullif(btrim(p_fields ->> 'first_note'), ''),
      coalesce(p_fields ->> 'second_text', ''), nullif(btrim(p_fields ->> 'second_transcription'), ''), nullif(btrim(p_fields ->> 'second_example'), ''), nullif(btrim(p_fields ->> 'second_note'), '')
    )
    returning id into v_id;
  end if;
  if p_card_id is not null then
    update public.curated_cards
    set part_of_speech_id = nullif(p_fields ->> 'part_of_speech_id', '')::smallint,
        first_text = coalesce(p_fields ->> 'first_text', ''), first_transcription = nullif(btrim(p_fields ->> 'first_transcription'), ''),
        first_example = nullif(btrim(p_fields ->> 'first_example'), ''), first_note = nullif(btrim(p_fields ->> 'first_note'), ''),
        second_text = coalesce(p_fields ->> 'second_text', ''), second_transcription = nullif(btrim(p_fields ->> 'second_transcription'), ''),
        second_example = nullif(btrim(p_fields ->> 'second_example'), ''), second_note = nullif(btrim(p_fields ->> 'second_note'), '')
    where id = p_card_id and deck_id = p_deck;
    if not found then
      raise exception 'unknown card' using errcode = '22023';
    end if;
  end if;
  update public.curated_decks set updated_at = now() where id = p_deck;
  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_content_save_curated_card(p_deck uuid, p_card_id uuid, p_fields jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_content_save_curated_card(p_deck uuid, p_card_id uuid, p_fields jsonb) TO authenticated;

comment on function public.fc_content_save_curated_card(p_deck uuid, p_card_id uuid, p_fields jsonb) is '
domain: content
primary_entity: curated_card
purpose: Save curated card
reads: curated_cards
writes: curated_cards, curated_decks
access: authenticated
sync_impact: curated_cards, curated_decks
';
