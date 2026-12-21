-- Deletes the cards of the listed decks, after their genders and sides
-- (BR-CATM-014); their progress rows go with the server cascade.
-- ?1 JSON array of deck ids (the whole subtree)
DELETE FROM cards WHERE deck_id IN (SELECT value FROM json_each(?1))
