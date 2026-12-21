-- ?1 box_id, ?2 attempt_count, ?3 success_count, ?4 last_answered_at, ?5 updated_at, ?6 id.
UPDATE card_progress SET box_id = ?1, attempt_count = ?2, success_count = ?3, last_answered_at = ?4, updated_at = ?5 WHERE id = ?6
