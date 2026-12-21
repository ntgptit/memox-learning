-- Adds study time to learning_ms.
-- ?1 milliseconds to add, ?2 updated_at, ?3 pair stat id.
UPDATE study_day_pair_stats SET learning_ms = learning_ms + ?1, updated_at = ?2 WHERE id = ?3
