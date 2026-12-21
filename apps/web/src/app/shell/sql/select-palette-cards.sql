SELECT
  c.id AS id,
  c.deck_id AS deck_id,
  MAX(CASE WHEN s.side = 'first' THEN s.text END) AS first_text,
  MAX(CASE WHEN s.side = 'second' THEN s.text END) AS second_text
FROM cards c
JOIN card_sides s ON s.card_id = c.id
GROUP BY c.id, c.deck_id
ORDER BY c.updated_at DESC
