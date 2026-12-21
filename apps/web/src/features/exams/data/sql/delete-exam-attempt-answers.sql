-- Drops the answers of a running attempt. ?1 attempt id.
DELETE FROM exam_attempt_answers WHERE attempt_id = ?1
