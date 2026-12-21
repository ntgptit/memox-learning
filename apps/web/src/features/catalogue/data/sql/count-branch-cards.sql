-- ?1 deck_id. How many cards the deck and its visible sub-decks hold in all (same branch as select-branch-card-rows.sql).
WITH RECURSIVE branch(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.id = ?1
  UNION
  SELECT child.id, b.depth + 1 FROM decks child JOIN branch b ON child.parent_id = b.id
  WHERE b.depth < 64 AND child.is_hidden = 0
)
SELECT COUNT(*) AS total FROM cards WHERE deck_id IN (SELECT id FROM branch)
