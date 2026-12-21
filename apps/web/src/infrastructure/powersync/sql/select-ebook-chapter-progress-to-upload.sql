-- The chapter-level ebook progress as the upload sends it to fc_ebooks_upsert_chapter_progress.
-- ?1 id.
SELECT ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at
FROM user_ebook_chapter_progress
WHERE id = ?1
