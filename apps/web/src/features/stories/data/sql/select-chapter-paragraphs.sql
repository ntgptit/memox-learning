-- The paragraphs of a chapter on this device (only for stories in the library) with their translation in the reading language (STY-51, STY-73),
-- in order. ?1 = chapter id, ?2 = reading language id (null: no translation).
-- The translation is a subquery: PowerSync tables are views, and SQLite scans the whole table for each row of a LEFT JOIN to a view on a column other than id.
SELECT p.id, p.chapter_id, p.position, p.kind, p.body, p.asset_id, p.caption,
       (SELECT t.body FROM story_paragraph_translations t WHERE t.paragraph_id = p.id AND t.language_id = ?2) AS translation
  FROM story_paragraphs p
 WHERE p.chapter_id = ?1
 ORDER BY p.position
