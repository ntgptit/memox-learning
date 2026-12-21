-- Moves the reading position (STY-16). ?1 = row id, ?2 = chapter id, ?3 = paragraph id, ?4 = char offset, ?5 = paragraph position,
-- ?6 = ratio, ?7 = read chapter ids (JSON array text), ?8 = read at, ?9 = now.
UPDATE user_story_progress
   SET chapter_id = ?2, paragraph_id = ?3, char_offset = ?4, paragraph_position = ?5, ratio = ?6, read_chapter_ids = ?7, read_at = ?8, updated_at = ?9
 WHERE id = ?1
