-- Saves a new answer (PowerSync views take no ON CONFLICT). ?1 id (attempt:question), ?2 attempt, ?3 user, ?4 question ref, ?5 answer (JSON), ?6 time_ms, ?7 checked_at, ?8 is_correct, ?9 saved_at.
INSERT INTO exam_attempt_answers (id, attempt_id, user_id, question_ref, answer, time_ms, checked_at, is_correct, saved_at)
SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9
WHERE NOT EXISTS (SELECT 1 FROM exam_attempt_answers WHERE id = ?1)
