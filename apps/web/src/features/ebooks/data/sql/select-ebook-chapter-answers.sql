SELECT id, block_id, item_id, exercise_version, answer_json, is_checked, is_correct, client_event_at, deleted_at
  FROM user_ebook_answers
 WHERE chapter_id = ?1
 ORDER BY client_event_at ASC
