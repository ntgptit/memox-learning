-- ?1 study_mode.
SELECT id, study_mode, status, state_schema_version, state, revision, started_at, updated_at
 FROM study_sessions
WHERE study_mode = ?1 AND status IN ('active', 'paused')
ORDER BY updated_at DESC
