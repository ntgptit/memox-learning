-- ?1 id.
SELECT b.position, d.first_language_id, d.second_language_id
 FROM cards c
 JOIN decks d ON d.id = c.deck_id
 LEFT JOIN card_progress p ON p.id = c.id
 LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.id = ?1
