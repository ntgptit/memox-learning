-- ?1 id, ?2 owner_id, ?3 study_mode, ?4 state_schema_version, ?5 state, ?6 revision, ?7 started_at, ?8 created_at, ?9 updated_at.
INSERT INTO study_sessions
  (id, owner_id, study_mode, status, state_schema_version, state, revision, started_at, completed_at, created_at, updated_at)
VALUES (?1, ?2, ?3, 'active', ?4, ?5, ?6, ?7, NULL, ?8, ?9)
