-- Deletes the sides of every card of the listed decks; runs after the
-- genders, which find their sides through these rows (BR-CATM-014).
-- ?1 JSON array of deck ids (the whole subtree)
DELETE FROM card_sides
WHERE card_id IN (SELECT c.id FROM cards c WHERE c.deck_id IN (SELECT value FROM json_each(?1)))
