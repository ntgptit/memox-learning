-- The box position of each of the given cards; a card with no progress row or no box has none (NULL).
-- ?1 card ids as a JSON array (jsonIds).
SELECT c.id AS card_id, b.position
 FROM cards c
 LEFT JOIN card_progress p ON p.id = c.id
 LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.id IN (SELECT value FROM json_each(?1))
