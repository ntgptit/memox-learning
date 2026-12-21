-- The learning cards (boxes 1..7, not excluded) of every root deck, for review reminders (WBS-SRS-DATA-007,
-- BR-SREM-008). Each deck's cards count for its root deck; hidden decks are included. The due instant itself is
-- computed by dueAt (features/srs/domain/card-state.ts) from last_answered_at and review_interval_ms, so the rule
-- stays in one place. The walk from each root stops at depth 64 and lists each deck once, as select-deck-tree-ids does.
-- Roots in creation order. No parameters.
WITH RECURSIVE tree(id, root_id, depth) AS (
  SELECT d.id, d.id, 0 FROM decks d WHERE d.parent_id IS NULL
  UNION ALL
  SELECT child.id, t.root_id, t.depth + 1
  FROM decks child JOIN tree t ON child.parent_id = t.id
  WHERE t.depth < 64
),
tree_decks(id, root_id, depth) AS MATERIALIZED (
  SELECT id, root_id, MIN(depth) FROM tree GROUP BY id
)
SELECT root.id AS root_id, root.first_name, root.second_name,
       b.position, b.review_interval_ms, p.is_excluded, p.last_answered_at
  FROM tree_decks t
  JOIN decks root ON root.id = t.root_id
  JOIN cards c ON c.deck_id = t.id
  JOIN card_progress p ON p.id = c.id
  JOIN srs_boxes b ON b.id = p.box_id
 WHERE b.position BETWEEN 1 AND 7
   AND COALESCE(p.is_excluded, 0) = 0
 ORDER BY root.created_at, root.id
