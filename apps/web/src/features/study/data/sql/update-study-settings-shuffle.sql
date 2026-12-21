-- ?1 shuffle_cards (0 or 1), ?2 updated_at, ?3 owner id (the settings row shares it).
UPDATE study_settings SET shuffle_cards = ?1, updated_at = ?2 WHERE id = ?3
