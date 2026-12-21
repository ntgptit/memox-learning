-- ?1 card ids as a JSON array (jsonIds).
DELETE FROM card_completed_games WHERE card_id IN (SELECT value FROM json_each(?1))
