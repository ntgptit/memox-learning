SELECT chapter_id,
       block_id,
       item_id,
       exercise_version,
       is_checked,
       client_event_at,
       deleted_at
  FROM user_ebook_answers
 WHERE (?1 IS NULL OR ebook_id = ?1)
