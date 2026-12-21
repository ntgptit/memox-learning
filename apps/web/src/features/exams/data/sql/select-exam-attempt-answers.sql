-- The saved answers of one attempt. ?1 = attempt id.
SELECT question_ref, answer, time_ms, checked_at, is_correct, saved_at FROM exam_attempt_answers WHERE attempt_id = ?1
