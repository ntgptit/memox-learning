-- Removes (?2 = now) or re-adds (?2 = NULL) a story on its existing library row. ?1 = row id, ?3 = now (ISO 8601).
UPDATE user_story_library
   SET deleted_at = ?2,
       added_at = CASE WHEN ?2 IS NULL THEN ?3 ELSE added_at END,
       updated_at = ?3
 WHERE id = ?1
