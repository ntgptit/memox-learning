-- "Learn again": back to the given box; counters stay.
-- ?1 box_id, ?2 last_answered_at, ?3 updated_at, ?4 card ids as a JSON array (jsonIds).
UPDATE card_progress SET box_id = ?1, last_answered_at = ?2, updated_at = ?3 WHERE id IN (SELECT value FROM json_each(?4))
