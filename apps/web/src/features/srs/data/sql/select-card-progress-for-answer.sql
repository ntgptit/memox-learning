-- The progress and box of one card, as an answer reads it.
-- ?1 card id.
SELECT c.id AS card_id, b.position, b.review_interval_ms, b.progress_percent, b.wrong_answer_action,
       p.is_excluded, p.last_answered_at, p.attempt_count, p.success_count
  FROM cards c
  JOIN card_progress p ON p.id = c.id
  LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.id = ?1
