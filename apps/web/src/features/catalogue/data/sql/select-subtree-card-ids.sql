-- The ids of every card of the listed decks and of all their sub-decks,
-- hidden ones included, each once, for a learning-state write on a
-- selection (BR-CSEL-006, BR-CSEL-015, BR-CSEL-016). The depth cap stops a
-- corrupt local parent cycle from looping (deepest real level is 4,
-- BR-CATM-013).
-- ?1 JSON array of deck ids
WITH RECURSIVE subtree(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.id IN (SELECT value FROM json_each(?1))
  UNION
  SELECT child.id, s.depth + 1 FROM decks child JOIN subtree s ON child.parent_id = s.id
  WHERE s.depth < 64
)
SELECT DISTINCT c.id
FROM cards c
WHERE c.deck_id IN (SELECT id FROM subtree)
ORDER BY c.id
