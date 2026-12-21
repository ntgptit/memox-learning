-- ?1 card ids as a JSON array (jsonIds). The card columns with box position and progress (last answer and box interval: due, §1.3), oldest first.
SELECT c.id, c.deck_id, c.part_of_speech_id, c.created_at, c.updated_at, b.position, p.is_excluded, p.id AS progress_id, p.last_answered_at, b.review_interval_ms
  FROM cards c
  LEFT JOIN card_progress p ON p.id = c.id
  LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.id IN (SELECT value FROM json_each(?1))
ORDER BY c.created_at, c.id
