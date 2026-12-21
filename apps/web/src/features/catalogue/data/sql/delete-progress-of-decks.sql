-- The progress rows of every card of the listed decks (a progress row shares its card's id).
-- ?1 deck ids as a JSON array (jsonIds), the whole subtree.
DELETE FROM card_progress WHERE id IN (SELECT id FROM cards WHERE deck_id IN (SELECT value FROM json_each(?1)))
