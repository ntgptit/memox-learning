-- Extends the deadline of an in-progress mock attempt while listening audio loads. ?1 deadline_at, ?2 last_activity_at, ?3 id.
UPDATE exam_attempts SET deadline_at = ?1, last_activity_at = ?2 WHERE id = ?3 AND status = 'in_progress' AND deadline_at IS NOT NULL
