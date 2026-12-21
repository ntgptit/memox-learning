-- Drops a running attempt. ?1 attempt id.
DELETE FROM exam_attempts WHERE id = ?1 AND status = 'in_progress'
