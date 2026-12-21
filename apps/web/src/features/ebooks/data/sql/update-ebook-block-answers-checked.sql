UPDATE user_ebook_answers
   SET is_checked = 1,
       is_correct = ?5,
       client_event_at = ?6,
       client_event_id = ?7,
       updated_at = ?6
 WHERE chapter_id = ?1
   AND block_id = ?2
   AND exercise_version = ?3
   AND item_id = ?4
   AND deleted_at IS NULL
