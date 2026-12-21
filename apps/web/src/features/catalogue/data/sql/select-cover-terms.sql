-- The first words of each deck's branch (the deck's own cards first, then its sub-decks'), up to three per deck, for the deck cover: the deck list and
-- the deck page (features/decks, M23 23.17) and "Bộ thẻ đang học" of the Học page (features/home, 23.12) read this one statement.
-- ?1 deck ids as a JSON array (jsonIds)
-- The depth cap stops a corrupt local parent cycle from looping (deepest real level is 4, BR-CATM-013).
WITH RECURSIVE branch(root_id, id, depth) AS (
  SELECT d.id, d.id, 0 FROM decks d WHERE d.id IN (SELECT value FROM json_each(?1))
  UNION ALL
  SELECT b.root_id, child.id, b.depth + 1 FROM decks child JOIN branch b ON child.parent_id = b.id WHERE b.depth < 8
)
SELECT root_id, text FROM (
  SELECT b.root_id AS root_id, s.text AS text,
    ROW_NUMBER() OVER (PARTITION BY b.root_id ORDER BY b.depth, c.created_at, c.id) AS position
  FROM branch b
  JOIN cards c ON c.deck_id = b.id
  JOIN card_sides s ON s.card_id = c.id AND s.side = 'first'
  WHERE s.text <> ''
)
WHERE position <= 3
ORDER BY root_id, position
