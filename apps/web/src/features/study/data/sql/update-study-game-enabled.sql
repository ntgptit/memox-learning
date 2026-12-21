-- ?1 is_enabled, ?2 updated_at, ?3 id.
UPDATE study_game_settings SET is_enabled = ?1, updated_at = ?2 WHERE id = ?3
