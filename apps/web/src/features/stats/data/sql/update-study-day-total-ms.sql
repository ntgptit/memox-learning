-- ?1 total_ms delta, ?2 updated_at, ?3 id.
UPDATE study_days SET total_ms = total_ms + ?1, updated_at = ?2 WHERE id = ?3
