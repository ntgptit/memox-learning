-- Deletes the listed decks, last of a deck delete (BR-CATM-014). Local
-- tables have no cascade: the list must hold every sub-deck
-- (select_deck_subtree_ids).
-- ?1 JSON array of deck ids (the whole subtree)
DELETE FROM decks WHERE id IN (SELECT value FROM json_each(?1))
