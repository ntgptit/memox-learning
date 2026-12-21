-- Unfinished New Learning sessions, the most recently saved first. No parameters.
SELECT id FROM study_sessions WHERE study_mode = 'new_learning' AND status IN ('active', 'paused') ORDER BY updated_at DESC
