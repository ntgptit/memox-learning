-- The snapshot of a study session as the upload sends it to save_study_session.
-- ?1 id.
SELECT id, study_mode, status, state_schema_version, state, revision, started_at
FROM study_sessions
WHERE id = ?1
