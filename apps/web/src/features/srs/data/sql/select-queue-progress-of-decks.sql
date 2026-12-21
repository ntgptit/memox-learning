-- The progress of every card of the decks that a mode asks this round: no mark of that mode yet, or every card when ?2 is 1 (Blitz).
-- ?1 deck ids as a JSON array (jsonIds), ?2 ignore marks (0 or 1), ?3 mode (check mark source).
SELECT c.id AS card_id, b.position, b.review_interval_ms, b.progress_percent, b.wrong_answer_action,
       p.is_excluded, p.last_answered_at, p.attempt_count, p.success_count
  FROM cards c
  JOIN card_progress p ON p.id = c.id
  LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.deck_id IN (SELECT value FROM json_each(?1))
  AND (?2 = 1 OR NOT EXISTS (SELECT 1 FROM card_check_marks m WHERE m.card_id = c.id AND m.source = ?3))
ORDER BY c.created_at, c.id
