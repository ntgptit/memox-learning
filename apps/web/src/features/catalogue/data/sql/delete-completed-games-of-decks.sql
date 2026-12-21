-- The passed games of every card of the listed decks; a deck delete runs it before the cards go.
-- ?1 deck ids as a JSON array (jsonIds), the whole subtree.
DELETE FROM card_completed_games WHERE card_id IN (SELECT id FROM cards WHERE deck_id IN (SELECT value FROM json_each(?1)))
