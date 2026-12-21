-- The text and translation languages of the published stories on this device: the catalogue's language filter takes the text ones
-- (is_text = 1), the reader the text language for the card font and the translation language for the translation's lang.
SELECT CAST(l.id AS INTEGER) AS id, l.code, l.name, CASE WHEN l.id IN (SELECT s.text_language_id FROM stories s) THEN 1 ELSE 0 END AS is_text
  FROM languages l
 WHERE l.id IN (SELECT s.text_language_id FROM stories s) OR l.id IN (SELECT t.language_id FROM story_translation_languages t)
 ORDER BY l.name
