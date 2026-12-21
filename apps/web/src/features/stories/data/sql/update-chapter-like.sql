-- Withdraws (?2 = now) or restores (?2 = NULL) a like on its existing row. ?1 = row id, ?3 = now (ISO 8601).
UPDATE story_chapter_likes
   SET deleted_at = ?2,
       updated_at = ?3
 WHERE id = ?1
