-- The check marks of every card of the listed decks.
-- ?1 deck ids as a JSON array (jsonIds), the whole subtree.
DELETE FROM card_check_marks WHERE card_id IN (SELECT id FROM cards WHERE deck_id IN (SELECT value FROM json_each(?1)))
