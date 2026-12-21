-- ?1 deck ids as a JSON array (jsonIds), or null for every deck. Every side (front or back) with the texts a search looks at, oldest card first.
SELECT s.card_id, s.side, s.text, s.transcription, s.example, s.note, c.created_at
  FROM card_sides s
  JOIN cards c ON c.id = s.card_id
WHERE ?1 IS NULL OR c.deck_id IN (SELECT value FROM json_each(?1))
ORDER BY c.created_at, c.id
