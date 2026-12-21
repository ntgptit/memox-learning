SELECT id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at
  FROM user_ebook_chapter_progress
 WHERE chapter_id = ?1
 ORDER BY updated_at DESC
 LIMIT 1
