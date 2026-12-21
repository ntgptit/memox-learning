-- The translation languages of a story in the editor's order; the first is the main one (STY-71). ?1 = story id.
SELECT CAST(l.language_id AS INTEGER) AS id, g.code
  FROM story_translation_languages l
  JOIN languages g ON g.id = CAST(l.language_id AS TEXT)
 WHERE l.story_id = ?1
 ORDER BY l.position
