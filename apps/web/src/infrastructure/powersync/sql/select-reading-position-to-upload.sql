-- The reading position as the upload sends it to fc_stories_save_reading_position.
-- ?1 id.
SELECT story_id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_chapter_ids, read_at
FROM user_story_progress
WHERE id = ?1
