-- The marked words of every chapter of a story kept on this device (STY-67) that have a meaning in the reading language (STY-79), with their
-- paragraph's body, in reading order. ?1 = story id, ?2 = reading language id.
SELECT t.id, p.body, t.start_offset AS start, t.char_count AS length, json_extract(t.meanings, '$."' || CAST(?2 AS INTEGER) || '"') AS meaning, t.transcription, t.lemma
  FROM story_glossary_terms t
  JOIN story_paragraphs p ON p.id = t.paragraph_id
  JOIN story_chapters c ON c.id = t.chapter_id
 WHERE c.story_id = ?1 AND json_extract(t.meanings, '$."' || CAST(?2 AS INTEGER) || '"') IS NOT NULL
 ORDER BY c.position, p.position, t.start_offset
