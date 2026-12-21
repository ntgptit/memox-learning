-- ?1 card_id.
SELECT (EXISTS (SELECT 1 FROM card_completed_games WHERE card_id = ?1)
OR EXISTS (SELECT 1 FROM card_progress p JOIN srs_boxes b ON b.id = p.box_id WHERE p.id = ?1 AND b.position > 0)) AS started
