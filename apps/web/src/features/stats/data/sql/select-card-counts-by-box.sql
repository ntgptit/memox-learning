-- How many cards sit in each review box, over the whole library (hidden decks included, excluded cards left out): the position of the card's box,
-- 0 for a card with no progress row yet (a card never studied is a new card, BR-SRS-037). No parameters.
SELECT COALESCE(b.position, 0) AS position, COUNT(c.id) AS cards
FROM cards c
LEFT JOIN card_progress p ON p.id = c.id
LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE COALESCE(p.is_excluded, 0) = 0
GROUP BY COALESCE(b.position, 0)
