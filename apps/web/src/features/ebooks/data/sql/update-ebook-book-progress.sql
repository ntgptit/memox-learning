UPDATE user_ebook_book_progress
   SET chapter_id = ?2,
       page_id = ?3,
       block_id = ?4,
       read_at = ?5,
       updated_at = ?6
 WHERE id = ?1
