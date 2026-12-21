-- ?1 id.
SELECT COUNT(*) AS count FROM study_game_settings WHERE is_enabled = 1 AND id <> ?1
