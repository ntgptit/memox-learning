-- How many cards sit at each learnt share, over the whole library (hidden decks included, excluded cards left out): the share is the progress_percent of the
-- card's review box, 0 for a card with no progress row yet (a card never studied is a new card, BR-SRS-037). No parameters.
SELECT COALESCE(b.progress_percent, 0) AS percent, COUNT(c.id) AS cards
FROM cards c
LEFT JOIN card_progress p ON p.id = c.id
LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE COALESCE(p.is_excluded, 0) = 0
GROUP BY COALESCE(b.progress_percent, 0)
