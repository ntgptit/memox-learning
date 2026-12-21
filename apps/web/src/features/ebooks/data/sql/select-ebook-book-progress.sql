SELECT id, ebook_id, chapter_id, page_id, block_id, read_at
  FROM user_ebook_book_progress
 WHERE ebook_id = ?1
 ORDER BY updated_at DESC
 LIMIT 1
