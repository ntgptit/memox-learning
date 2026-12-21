-- ?1 id. The version of a session row, to tell a save by this tab from one synced from another device.
SELECT study_mode, state_schema_version, status, revision, state FROM study_sessions WHERE id = ?1
