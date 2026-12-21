-- Starts an attempt on the device. ?1 id, ?2 user, ?3 version, ?4 mode, ?5 skill, ?6 started_at, ?7 deadline_at,
-- ?8 assignment (null: a personal attempt; the server decides whether it counts, EDU_PLATFORM §6.4), ?9 settings chosen at
-- the start (JSON text, null for none; docs/product/features/2026-12-17-exam-attempt-settings-design.md).
INSERT INTO exam_attempts (id, user_id, version_id, mode, skill, status, started_at, deadline_at, submitted_at, last_activity_at, assignment_id, settings, active_ms) VALUES (?1, ?2, ?3, ?4, ?5, 'in_progress', ?6, ?7, NULL, ?6, ?8, ?9, 0)
