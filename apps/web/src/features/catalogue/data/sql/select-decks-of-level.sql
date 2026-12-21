-- The decks directly under one parent (null: the roots) and every sub-deck below them, hidden ones included, by name: the decks one
-- level of the deck list needs, instead of the whole tree. The depth cap stops a corrupt local parent cycle from looping (deepest
-- real level is 4, BR-CATM-013).
-- ?1 parent deck id, or null for the root decks
WITH RECURSIVE level(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.parent_id IS ?1
  UNION
  SELECT child.id, l.depth + 1 FROM decks child JOIN level l ON child.parent_id = l.id
  WHERE l.depth < 64
)
SELECT id, parent_id, first_language_id, second_language_id, first_name, second_name,
  author, place, note, link, is_hidden, illustration_key, created_at, updated_at
FROM decks
WHERE id IN (SELECT id FROM level)
ORDER BY first_name, second_name
