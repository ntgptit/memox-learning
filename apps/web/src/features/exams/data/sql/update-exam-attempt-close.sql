-- Closes an attempt. ?1 attempt id, ?2 status (submitted or expired), ?3 closed at.
UPDATE exam_attempts SET status = ?2, submitted_at = ?3, last_activity_at = MAX(last_activity_at, ?3), last_question_ref = NULL, audio_positions = NULL WHERE id = ?1 AND status = 'in_progress'
