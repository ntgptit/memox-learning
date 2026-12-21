UPDATE user_ebook_chapter_progress
   SET revision_id = ?2,
       page_id = ?3,
       block_id = ?4,
       char_offset = ?5,
       block_position = ?6,
       completion_pct = ?7,
       read_at = ?8,
       updated_at = ?9
 WHERE id = ?1
