-- ?1 deck ids as a JSON array (jsonIds).
SELECT id FROM cards WHERE deck_id IN (SELECT value FROM json_each(?1))
