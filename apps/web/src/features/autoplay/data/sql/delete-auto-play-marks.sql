-- The Auto play marks of the given cards: a new round (the show went past its last card).
-- ?1 card ids as a JSON array (jsonIds).
DELETE FROM card_check_marks WHERE source = 'auto_play' AND card_id IN (SELECT value FROM json_each(?1))
