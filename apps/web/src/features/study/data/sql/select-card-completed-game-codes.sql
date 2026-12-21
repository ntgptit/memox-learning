-- ?1 card_id.
SELECT g.code FROM card_completed_games c JOIN study_games g ON g.id = c.game_id WHERE c.card_id = ?1
