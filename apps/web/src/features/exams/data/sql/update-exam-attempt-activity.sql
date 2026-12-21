-- Notes activity on a running attempt. ?1 attempt id, ?2 at.
UPDATE exam_attempts SET last_activity_at = ?2 WHERE id = ?1 AND status = 'in_progress'
