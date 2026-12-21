-- ?1 card ids as a JSON array (jsonIds).
DELETE FROM card_check_marks WHERE card_id IN (SELECT value FROM json_each(?1))
