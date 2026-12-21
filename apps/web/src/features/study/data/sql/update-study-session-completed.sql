-- ?1 state, ?2 revision, ?3 completed_at, ?4 updated_at, ?5 id, ?6 state_schema_version.
UPDATE study_sessions
  SET state = ?1, status = 'completed', revision = ?2, completed_at = ?3, updated_at = ?4, state_schema_version = ?6
WHERE id = ?5
