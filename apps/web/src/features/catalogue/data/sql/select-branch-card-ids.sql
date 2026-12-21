-- ?1 deck_id. The ids of every card of the deck and of its visible sub-decks, oldest first, without reading their texts (select all on the branch).
WITH RECURSIVE branch(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.id = ?1
  UNION
  SELECT child.id, b.depth + 1 FROM decks child JOIN branch b ON child.parent_id = b.id
  WHERE b.depth < 64 AND child.is_hidden = 0
)
SELECT id FROM cards WHERE deck_id IN (SELECT id FROM branch) ORDER BY created_at, id
