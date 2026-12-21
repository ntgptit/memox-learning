-- ?1 id, ?2 parent_id.
SELECT id FROM decks WHERE id = ?1 AND parent_id IS NOT ?2
