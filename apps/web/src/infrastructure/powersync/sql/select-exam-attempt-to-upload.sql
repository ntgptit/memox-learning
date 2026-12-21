-- One local exam attempt as the upload sends it to exam_save_attempt (docs/architecture/offline-sync.md step 4). assignment_id: the class
-- assignment it was made for, null outside one (docs/product/features/edu-platform.md §6.4). settings: JSON text of the practice
-- choices (docs/product/features/2026-12-17-exam-attempt-settings-design.md); active_ms: time a timed practice has run. ?1 attempt id.
SELECT id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id, last_question_ref, audio_positions, settings, active_ms FROM exam_attempts WHERE id = ?1
