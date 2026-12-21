-- Keeps the time a timed practice has run (TPK-CLI-51): it only grows, and only while the attempt runs. ?1 attempt id, ?2 active_ms.
UPDATE exam_attempts SET active_ms = MAX(COALESCE(active_ms, 0), ?2) WHERE id = ?1 AND status = 'in_progress'
