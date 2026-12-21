-- ?1 is_hidden, ?2 updated_at, ?3 id.
UPDATE decks SET is_hidden = ?1, updated_at = ?2 WHERE id = ?3
