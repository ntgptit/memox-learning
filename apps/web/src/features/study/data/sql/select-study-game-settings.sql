-- No parameters.
SELECT g.code, s.is_enabled FROM study_game_settings s JOIN study_games g ON g.id = s.game_id
