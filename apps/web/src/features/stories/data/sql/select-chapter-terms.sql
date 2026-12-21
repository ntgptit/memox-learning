-- The reviewed marked words of a chapter on this device that have a meaning in the reading language (STY-65, STY-79), in the shape
-- fc_stories_get_chapter returns them. ?1 = chapter id, ?2 = reading language id.
SELECT t.id, t.paragraph_id, t.start_offset AS start, t.char_count AS length, t.source, t.card_id,
       json_extract(t.meanings, '$."' || CAST(?2 AS INTEGER) || '"') AS meaning, t.transcription, pos.abbreviation AS part_of_speech, t.lemma
  FROM story_glossary_terms t
  LEFT JOIN parts_of_speech pos ON pos.id = CAST(t.part_of_speech_id AS TEXT)
 WHERE t.chapter_id = ?1 AND json_extract(t.meanings, '$."' || CAST(?2 AS INTEGER) || '"') IS NOT NULL
 ORDER BY t.paragraph_id, t.start_offset
