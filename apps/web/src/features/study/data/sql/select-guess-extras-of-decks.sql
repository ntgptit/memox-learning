-- The answers (meanings: second side, not empty; Guess asks the vocabulary and offers meanings) of the cards of the decks, oldest first: spare wrong options for Guess.
-- ?1 deck ids as a JSON array (jsonIds), ?2 most rows.
SELECT s.card_id, s.text
  FROM card_sides s
  JOIN cards c ON c.id = s.card_id
WHERE s.side = 'second' AND s.text <> '' AND c.deck_id IN (SELECT value FROM json_each(?1))
ORDER BY c.created_at, c.id
LIMIT ?2
