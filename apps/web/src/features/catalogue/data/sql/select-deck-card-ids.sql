-- ?1 deck_id.
SELECT id FROM cards WHERE deck_id = ?1 ORDER BY created_at, id
