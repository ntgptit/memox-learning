-- ?1 box_id, ?2 last_answered_at, ?3 updated_at, ?4 id.
UPDATE card_progress
  SET box_id = ?1, attempt_count = attempt_count + 1, success_count = success_count + 1,
      last_answered_at = ?2, updated_at = ?3
WHERE id = ?4
