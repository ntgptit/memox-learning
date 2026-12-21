-- No parameters.
SELECT c.id AS card_id, c.deck_id, p.id AS progress_id, p.is_excluded, p.last_answered_at, b.position, b.review_interval_ms, b.progress_percent, c.created_at
FROM cards c
LEFT JOIN card_progress p ON p.id = c.id
LEFT JOIN srs_boxes b ON b.id = p.box_id
