-- ?1 deck_id, ?2 updated_at, ?3 id.
UPDATE cards SET deck_id = ?1, updated_at = ?2 WHERE id = ?3
