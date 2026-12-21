-- The ancestors of a deck, root first, without the deck itself: their count
-- is the deck's level (BR-CATM-013) and they make its breadcrumb. The client
-- and the server (guard_deck_parent_cycle) refuse a move that would loop, but
-- offline devices can still sync one in; the depth cap stops such a cycle
-- from looping forever.
-- ?1 deck id
-- path lists the ids already visited: a parent cycle ends at the first repeat
-- instead of listing the same decks until the depth cap.
WITH RECURSIVE ancestors(id, parent_id, depth, path) AS (
  SELECT d.id, d.parent_id, 0, ',' || d.id || ',' FROM decks d WHERE d.id = ?1
  UNION ALL
  SELECT p.id, p.parent_id, a.depth + 1, a.path || p.id || ',' FROM decks p JOIN ancestors a ON p.id = a.parent_id
  WHERE a.depth < 64 AND instr(a.path, ',' || p.id || ',') = 0
)
SELECT d.id, d.parent_id, d.first_language_id, d.second_language_id, d.first_name, d.second_name,
  d.author, d.place, d.note, d.link, d.is_hidden, d.illustration_key, d.created_at, d.updated_at
FROM ancestors a
JOIN decks d ON d.id = a.id
WHERE a.depth > 0
ORDER BY a.depth DESC
