-- Each found card carries its deck's language (WBS 25.1; stories-multilingual.md STY-77).

CREATE OR REPLACE FUNCTION public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_key text := private.fc_stories_get_term_key(p_word);
begin
  perform public.fc_accounts_assert_content_editor();
  if v_key is null then
    return '[]'::jsonb;
  end if;
  -- STY-60: cards of the linked decks whose front is the word, or starts with it (a Korean word often carries a particle), exact ones first.
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', f.id, 'front', f.first_text, 'meaning', f.second_text, 'transcription', f.first_transcription,
      'part_of_speech_id', f.part_of_speech_id, 'deck_name', f.deck_name, 'language_id', f.language_id) order by f.rank, f.deck_position, f.card_position)
    from (
      select cc.id, cc.first_text, cc.second_text, cc.first_transcription, cc.part_of_speech_id, coalesce(nullif(d.first_name, ''), d.second_name) as deck_name, d.second_language_id as language_id,
        case when private.fc_stories_get_term_key(cc.first_text) = v_key then 0 else 1 end as rank, sd."position" as deck_position, cc."position" as card_position
      from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id join public.curated_cards cc on cc.deck_id = d.id
        join public.stories s on s.id = sd.story_id
      where sd.story_id = p_story_id and s.deleted_at is null and d.status = 'published'
        and (private.fc_stories_get_term_key(cc.first_text) = v_key
          or (char_length(private.fc_stories_get_term_key(cc.first_text)) < char_length(v_key)
            and starts_with(v_key, private.fc_stories_get_term_key(cc.first_text))))
      order by rank, deck_position, card_position
      limit 10) f), '[]'::jsonb);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) TO authenticated;

comment on function public.fc_stories_find_deck_cards(p_story_id uuid, p_word text) is '
domain: stories
primary_entity: story_deck
purpose: Up to 10 cards of a story''s linked decks whose front is the word or the start of it, for an editor taking a meaning from a card (STY-60)
reads: stories, story_decks, curated_decks, curated_cards
writes: none
access: authenticated (content editor)
sync_impact: none
';
