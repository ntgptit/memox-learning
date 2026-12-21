-- "Reset statistics": back to the given box with zero counters.
-- ?1 box_id, ?2 last_answered_at, ?3 updated_at, ?4 card ids as a JSON array (jsonIds).
UPDATE card_progress
  SET box_id = ?1, attempt_count = 0, success_count = 0, last_answered_at = ?2, updated_at = ?3
WHERE id IN (SELECT value FROM json_each(?4))
