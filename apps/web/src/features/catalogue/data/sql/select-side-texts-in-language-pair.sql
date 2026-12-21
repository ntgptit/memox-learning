-- Duplicate candidates "in all decks" (BR-WSET-007): the texts of one stored
-- side of every card under each root deck whose pair holds both languages,
-- in either stored order. Only the roots are filtered by pair; a reversed
-- root contributes the texts of its own slot (FEAT-LANGUAGE-PAIRS/Q7), and
-- its sub-decks count whatever their pair (BR-WEDT-007). Normalising and
-- comparing the texts runs in TypeScript. The depth cap stops a corrupt local
-- cycle from looping forever.
-- ?1 language id, ?2 the other language id, ?3 side ('first' | 'second')
WITH RECURSIVE tree(id, depth) AS (
  SELECT d.id, 0 FROM decks d
  WHERE d.parent_id IS NULL
    AND (
      (d.first_language_id = ?1 AND d.second_language_id = ?2)
      OR (d.first_language_id = ?2 AND d.second_language_id = ?1)
    )
  UNION ALL
  SELECT child.id, t.depth + 1 FROM decks child JOIN tree t ON child.parent_id = t.id
  WHERE t.depth < 64
)
SELECT s.card_id, s.text
FROM cards c
JOIN card_sides s ON s.card_id = c.id AND s.side = ?3
WHERE c.deck_id IN (SELECT id FROM tree)
