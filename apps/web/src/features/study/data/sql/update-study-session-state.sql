-- ?1 state, ?2 status, ?3 revision, ?4 updated_at, ?5 id, ?6 state_schema_version (a v3 row upgraded in memory is saved as v4).
UPDATE study_sessions SET state = ?1, status = ?2, revision = ?3, updated_at = ?4, state_schema_version = ?6 WHERE id = ?5
