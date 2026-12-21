-- Which of the given cards were already played by Auto play (card_check_marks.source = 'auto_play', Q-CL3).
-- ?1 card ids as a JSON array (jsonIds).
SELECT card_id FROM card_check_marks WHERE source = 'auto_play' AND card_id IN (SELECT value FROM json_each(?1))
