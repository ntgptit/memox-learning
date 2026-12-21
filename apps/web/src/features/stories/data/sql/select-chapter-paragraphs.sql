-- The paragraphs of a chapter on this device (only for stories in the library) with their translation in the reading language (STY-51, STY-73),
-- in order. ?1 = chapter id, ?2 = reading language id (null: no translation).
SELECT p.id, p.chapter_id, p.position, p.kind, p.body, p.asset_id, p.caption, t.body AS translation
  FROM story_paragraphs p
  LEFT JOIN story_paragraph_translations t ON t.paragraph_id = p.id AND t.language_id = ?2
 WHERE p.chapter_id = ?1
 ORDER BY p.position
