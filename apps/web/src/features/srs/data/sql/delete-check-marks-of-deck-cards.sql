-- A new round of a mode: that source's marks on the cards of the decks.
-- ?1 source, ?2 deck ids as a JSON array (jsonIds).
DELETE FROM card_check_marks WHERE source = ?1 AND card_id IN (SELECT id FROM cards WHERE deck_id IN (SELECT value FROM json_each(?2)))
