-- Marks a Learn game completed for a card. The id is keyed
-- (keyedRowId(card_completed_games, [card_id, game_id])), so inserting the
-- same game again leaves the one row (PowerSync views take no ON CONFLICT).
-- Written after the card's progress row, in the same transaction.
-- ?1 id, ?2 owner_id, ?3 card_id, ?4 game_id (study_games.id), ?5 created_at and updated_at (ISO-8601 UTC)
INSERT INTO card_completed_games (id, owner_id, card_id, game_id, created_at, updated_at)
SELECT ?1, ?2, ?3, ?4, ?5, ?5
WHERE NOT EXISTS (SELECT 1 FROM card_completed_games WHERE id = ?1)
