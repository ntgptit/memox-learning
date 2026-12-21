-- ?1 id.
SELECT id, study_mode, status, state_schema_version, state, revision, started_at, updated_at
FROM study_sessions WHERE id = ?1 AND status IN ('active', 'paused')
