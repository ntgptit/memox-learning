-- Moves the learner's place in a chapter (STY-16, RP7). ?1 = row id, ?2 = paragraph id, ?3 = char offset, ?4 = paragraph position,
-- ?5 = ratio, ?6 = read at, ?7 = now.
UPDATE user_chapter_progress
   SET paragraph_id = ?2, char_offset = ?3, paragraph_position = ?4, ratio = ?5, read_at = ?6, updated_at = ?7
 WHERE id = ?1
