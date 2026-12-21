-- Deletes the side genders of every card of the listed decks. Local tables
-- have no cascade, so a deck delete runs it first (BR-CATM-014): genders,
-- sides, cards, then decks; progress rows go with the server cascade.
-- ?1 JSON array of deck ids (the whole subtree)
DELETE FROM card_side_genders
WHERE card_side_id IN (
  SELECT s.id FROM card_sides s
  JOIN cards c ON c.id = s.card_id
  WHERE c.deck_id IN (SELECT value FROM json_each(?1))
)
