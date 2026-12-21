-- The attempt still running for the same version, mode, section and assignment (null: a personal attempt), newest first.
-- ?1 user, ?2 version, ?3 mode, ?4 skill (null: whole exam), ?5 assignment (null: none).
SELECT id FROM exam_attempts WHERE user_id = ?1 AND version_id = ?2 AND mode = ?3 AND skill IS ?4 AND assignment_id IS ?5 AND status = 'in_progress' ORDER BY started_at DESC LIMIT 1
