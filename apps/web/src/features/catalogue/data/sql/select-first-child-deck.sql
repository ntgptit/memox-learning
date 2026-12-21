-- ?1 parent_id.
SELECT id FROM decks WHERE parent_id = ?1 LIMIT 1
