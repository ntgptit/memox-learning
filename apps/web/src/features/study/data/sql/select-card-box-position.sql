-- ?1 id.
SELECT b.position FROM card_progress p LEFT JOIN srs_boxes b ON b.id = p.box_id WHERE p.id = ?1
