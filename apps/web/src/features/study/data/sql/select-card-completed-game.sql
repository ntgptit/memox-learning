-- ?1 card_id, ?2 game_id.
SELECT id FROM card_completed_games WHERE card_id = ?1 AND game_id = ?2
