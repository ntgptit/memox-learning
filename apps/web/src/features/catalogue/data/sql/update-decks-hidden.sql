-- ?1 is_hidden (0 or 1), ?2 updated_at, ?3 deck ids as a JSON array (jsonIds).
UPDATE decks SET is_hidden = ?1, updated_at = ?2 WHERE id IN (SELECT value FROM json_each(?3))
