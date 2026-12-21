-- ?1 card ids as a JSON array (jsonIds).
SELECT card_id, text FROM card_sides WHERE side = 'first' AND card_id IN (SELECT value FROM json_each(?1))
