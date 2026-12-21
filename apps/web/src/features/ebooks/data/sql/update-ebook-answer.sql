UPDATE user_ebook_answers
   SET revision_id = ?2,
       answer_json = ?3,
       is_checked = ?4,
       is_correct = ?5,
       client_event_at = ?6,
       deleted_at = NULL,
       client_event_id = ?7,
       updated_at = ?6
 WHERE id = ?1
