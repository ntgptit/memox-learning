-- Changes a saved answer. ?1 id, ?2 answer (JSON), ?3 time_ms, ?4 checked_at, ?5 is_correct, ?6 saved_at.
UPDATE exam_attempt_answers SET answer = ?2, time_ms = ?3, checked_at = ?4, is_correct = ?5, saved_at = ?6 WHERE id = ?1 AND checked_at IS NULL
