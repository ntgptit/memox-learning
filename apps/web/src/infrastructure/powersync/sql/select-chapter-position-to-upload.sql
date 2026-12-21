-- The place in a chapter as the upload sends it to fc_stories_save_chapter_position.
-- ?1 id.
SELECT chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_at
FROM user_chapter_progress
WHERE id = ?1
