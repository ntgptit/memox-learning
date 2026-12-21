-- The book-level ebook reading position as the upload sends it to fc_ebooks_upsert_book_progress.
-- ?1 id.
SELECT ebook_id, chapter_id, page_id, block_id, read_at
FROM user_ebook_book_progress
WHERE id = ?1
