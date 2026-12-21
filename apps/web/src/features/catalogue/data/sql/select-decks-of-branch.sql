-- One deck and every sub-deck below it, hidden ones included, by name: the decks the page of a deck needs the counts of, instead of
-- the whole tree. The depth cap stops a corrupt local parent cycle from looping (deepest real level is 4, BR-CATM-013).
-- ?1 deck id
WITH RECURSIVE branch(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.id = ?1
  UNION
  SELECT child.id, b.depth + 1 FROM decks child JOIN branch b ON child.parent_id = b.id
  WHERE b.depth < 64
)
SELECT id, parent_id, first_language_id, second_language_id, first_name, second_name,
  author, place, note, link, is_hidden, illustration_key, created_at, updated_at
FROM decks
WHERE id IN (SELECT id FROM branch)
ORDER BY first_name, second_name
