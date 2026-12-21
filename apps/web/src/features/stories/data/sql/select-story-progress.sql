-- The learner's reading positions in a story, newest first: a device that saved before it synced may hold two rows (STY-17).
-- ?1 = story id.
SELECT id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_chapter_ids, read_at
  FROM user_story_progress
 WHERE story_id = ?1
 ORDER BY COALESCE(read_at, updated_at) DESC, id DESC
