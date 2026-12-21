-- ?1 card id.
DELETE FROM card_side_genders WHERE card_side_id IN (SELECT id FROM card_sides WHERE card_id = ?1)
