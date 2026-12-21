SELECT id,
       client_event_at,
       deleted_at
  FROM user_ebook_answers
 WHERE id = ?1
