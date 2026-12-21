-- ?1 card ids as a JSON array (jsonIds).
SELECT id, deck_id FROM cards WHERE id IN (SELECT value FROM json_each(?1))
