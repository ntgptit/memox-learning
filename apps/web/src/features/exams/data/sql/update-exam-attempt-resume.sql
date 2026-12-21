-- Saves the learner's current question and audio playback positions for resume. ?1 last_question_ref, ?2 audio_positions (JSON), ?3 last_activity_at, ?4 attempt id.
UPDATE exam_attempts SET last_question_ref = ?1, audio_positions = ?2, last_activity_at = MAX(last_activity_at, ?3) WHERE id = ?4 AND status = 'in_progress'
