-- Where the learner stopped in each chapter of a story, newest first: a device that saved before it synced may hold two rows of a chapter (STY-17, RP7).
-- ?1 = story id.
SELECT id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_at
  FROM user_chapter_progress
 WHERE story_id = ?1
 ORDER BY read_at DESC, id DESC
