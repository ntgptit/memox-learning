-- Deck matches write the language of the text they sit on (story_glossary_terms.language_id, stories-editions.md ED10).
-- Rollback plan: re-run the function from supabase/migrations/20261212110100_alter_fc_stories_match_chapter_terms_meanings.sql
-- (only while story_glossary_terms.language_id is nullable or dropped); no data changes.

CREATE OR REPLACE FUNCTION private.fc_stories_match_chapter_terms(p_chapter_id uuid) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  -- Common Korean particles, longest first; tried only when the whole word matches no card (STY-57, no morphological analyser yet).
  c_particles constant text[] := array['에서부터', '으로부터', '에게서', '한테서', '께서는', '에서는', '에게는', '으로는',
    '에서', '에게', '한테', '께서', '으로', '부터', '까지', '처럼', '보다', '마다', '만큼', '조차', '이랑', '이나', '하고', '이다', '이에요', '예요',
    '은', '는', '이', '가', '을', '를', '에', '의', '로', '와', '과', '도', '만', '랑'];
  v_story public.stories;
  v_is_korean boolean;
  v_cards jsonb;
  v_paragraph record;
  v_token text;
  v_from integer;
  v_start integer;
  v_word text;
  v_key text;
  v_length integer;
  v_card text;
  v_meanings jsonb;
  v_particle text;
  v_range int4range;
  v_manual int4range[];
  v_matches jsonb := '[]';
  v_count integer;
begin
  select s.* into v_story from public.story_chapters c join public.stories s on s.id = c.story_id where c.id = p_chapter_id;
  if v_story.is_learnable then
    v_is_korean := exists (select 1 from public.languages l where l.id = v_story.text_language_id and l.code = 'ko');
    -- STY-78: one match per front. Per language the earliest linked deck, then the earliest card, gives the meaning; the card of the
    -- earliest deck over all languages identifies the match. Fronts of several words are not matched (single words only).
    with f as (
      select private.fc_stories_get_term_key(cc.first_text) as key, d.second_language_id as language_id, cc.id as card_id,
        left(btrim(cc.second_text), 500) as meaning, sd."position" as deck_position, cc."position" as card_position
      from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id join public.curated_cards cc on cc.deck_id = d.id
        join public.story_translation_languages l on l.story_id = sd.story_id and l.language_id = d.second_language_id
      where sd.story_id = v_story.id and d.status = 'published' and d.first_language_id = v_story.text_language_id
    ), firsts as (
      select distinct on (f.key, f.language_id) f.* from f where f.key is not null and f.key !~ '\s'
      order by f.key, f.language_id, f.deck_position, f.card_position
    )
    select jsonb_object_agg(k.key, jsonb_build_object('card_id', k.card_id, 'meanings', k.meanings)) into v_cards
    from (select firsts.key, (array_agg(firsts.card_id order by firsts.deck_position, firsts.card_position))[1] as card_id,
            jsonb_object_agg(firsts.language_id::text, firsts.meaning) as meanings
          from firsts group by firsts.key) k;
  end if;

  if v_cards is not null then
    for v_paragraph in select p.id, p.body ->> 'text' as body from public.story_paragraphs p
      where p.chapter_id = p_chapter_id and p.deleted_at is null and p.kind in ('text', 'heading', 'quote') loop
      -- A manual marked word always wins over a deck match on the same range (STY-57).
      select coalesce(array_agg(int4range(g.start_offset, g.start_offset + g.char_count)), '{}') into v_manual
      from public.story_glossary_terms g where g.paragraph_id = v_paragraph.id and g.source = 'manual' and g.deleted_at is null;
      v_from := 1;
      for v_token in select m[1] from regexp_matches(v_paragraph.body, '(\S+)', 'g') as m loop
        -- 0-based offset of the token, counted in characters as the marks and manual terms are.
        v_start := strpos(substr(v_paragraph.body, v_from), v_token) + v_from - 2;
        v_from := v_start + char_length(v_token) + 1;
        v_word := regexp_replace(v_token, '^[^[:alnum:]]+', '');
        v_start := v_start + char_length(v_token) - char_length(v_word);
        v_word := regexp_replace(v_word, '[^[:alnum:]]+$', '');
        continue when v_word = '';
        v_key := private.fc_stories_get_term_key(v_word);
        v_length := char_length(v_word);
        v_card := v_cards -> v_key ->> 'card_id';
        v_meanings := v_cards -> v_key -> 'meanings';
        -- Only the stem is marked when a particle is stripped, and only when normalising kept the word's length (offsets stay exact).
        if v_card is null and v_is_korean and char_length(v_key) = v_length then
          foreach v_particle in array c_particles loop
            if v_length > char_length(v_particle) and right(v_key, char_length(v_particle)) = v_particle then
              v_card := v_cards -> left(v_key, -char_length(v_particle)) ->> 'card_id';
              v_meanings := v_cards -> left(v_key, -char_length(v_particle)) -> 'meanings';
              if v_card is not null then
                v_length := v_length - char_length(v_particle);
                exit;
              end if;
            end if;
          end loop;
        end if;
        continue when v_card is null;
        v_range := int4range(v_start, v_start + v_length);
        continue when v_range && any (v_manual);
        v_matches := v_matches || jsonb_build_object('paragraph_id', v_paragraph.id, 'start', v_start, 'length', v_length, 'card_id', v_card,
          'meanings', v_meanings);
      end loop;
    end loop;
  end if;

  -- Same word on the same range from the same card keeps its row, so a match an editor turned off stays off (AC-ST09).
  update public.story_glossary_terms g set deleted_at = now()
  where g.chapter_id = p_chapter_id and g.source = 'deck' and g.deleted_at is null and not exists (
    select 1 from jsonb_to_recordset(v_matches) as m(paragraph_id uuid, start integer, length integer, card_id uuid)
    where m.paragraph_id = g.paragraph_id and m.start = g.start_offset and m.length = g.char_count and m.card_id = g.card_id);
  update public.story_glossary_terms g
  set meanings = m.meanings, transcription = left(nullif(btrim(coalesce(cc.first_transcription, '')), ''), 200), part_of_speech_id = cc.part_of_speech_id
  from jsonb_to_recordset(v_matches) as m(paragraph_id uuid, start integer, length integer, card_id uuid, meanings jsonb), public.curated_cards cc
  where g.chapter_id = p_chapter_id and g.source = 'deck' and g.deleted_at is null and cc.id = g.card_id
    and m.paragraph_id = g.paragraph_id and m.start = g.start_offset and m.length = g.char_count and m.card_id = g.card_id
    and (g.meanings, g.transcription, g.part_of_speech_id) is distinct from
      (m.meanings, left(nullif(btrim(coalesce(cc.first_transcription, '')), ''), 200), cc.part_of_speech_id);
  insert into public.story_glossary_terms (paragraph_id, chapter_id, language_id, start_offset, char_count, source, card_id, meanings, transcription, part_of_speech_id)
  select m.paragraph_id, p_chapter_id, v_story.text_language_id, m.start, m.length, 'deck', m.card_id, m.meanings,
    left(nullif(btrim(coalesce(cc.first_transcription, '')), ''), 200), cc.part_of_speech_id
  from jsonb_to_recordset(v_matches) as m(paragraph_id uuid, start integer, length integer, card_id uuid, meanings jsonb)
    join public.curated_cards cc on cc.id = m.card_id
  where not exists (select 1 from public.story_glossary_terms g where g.paragraph_id = m.paragraph_id and g.source = 'deck'
    and g.deleted_at is null and g.start_offset = m.start and g.char_count = m.length and g.card_id = m.card_id);
  select count(*) into v_count from public.story_glossary_terms g where g.chapter_id = p_chapter_id and g.source = 'deck' and g.deleted_at is null;
  return v_count;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_stories_match_chapter_terms(p_chapter_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_stories_match_chapter_terms(p_chapter_id uuid) is '
domain: stories
primary_entity: story_glossary_term
purpose: Mark the words of a chapter that match a card of the story''s linked decks, keeping turned-off matches off; returns the deck terms (STY-56, STY-57, AC-ST09)
reads: story_translation_languages, stories, languages, story_decks, curated_decks, curated_cards, story_paragraphs, story_glossary_terms
writes: story_glossary_terms
access: internal (called by the stories editor routines)
sync_impact: story_content
';
