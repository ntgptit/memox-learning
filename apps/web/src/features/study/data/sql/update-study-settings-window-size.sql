-- ?1 window_size, ?2 updated_at, ?3 owner id (the settings row shares it).
UPDATE study_settings SET window_size = ?1, updated_at = ?2 WHERE id = ?3
