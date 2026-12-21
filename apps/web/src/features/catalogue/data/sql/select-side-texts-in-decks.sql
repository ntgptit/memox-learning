-- ?1 deck ids as a JSON array (jsonIds). The texts of every side of the cards in those decks (duplicate check).
SELECT s.card_id, s.side, s.text FROM card_sides s JOIN cards c ON c.id = s.card_id WHERE c.deck_id IN (SELECT value FROM json_each(?1))
