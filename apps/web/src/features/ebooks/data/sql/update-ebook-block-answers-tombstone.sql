UPDATE user_ebook_answers
   SET deleted_at = ?6,
       client_event_at = ?6,
       client_event_id = ?7,
       updated_at = ?6
 WHERE user_id = ?1
   AND chapter_id = ?2
   AND block_id = ?3
   AND exercise_version = ?4
   AND item_id IN (SELECT value FROM json_each(?5))
   AND (client_event_at IS NULL OR strftime('%Y-%m-%dT%H:%M:%f', client_event_at) <= strftime('%Y-%m-%dT%H:%M:%f', ?6))
