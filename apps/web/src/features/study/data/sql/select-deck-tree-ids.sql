-- The played deck and all its sub-decks, hidden ones included, in the tree
-- order of select_deck_tree_study_cards (depth first, each level by
-- created_at then id). in_hidden_sub_deck is 1 at and below any hidden
-- sub-deck, never for the played deck (BR-WSEL-014). The walk stops at depth
-- 64 and lists each deck once, as select_pair_cards and count_subtree_cards
-- do.
-- ?1 played deck id
WITH RECURSIVE tree(id, in_hidden_sub_deck, sort_path, depth) AS (
  SELECT d.id, 0, d.id, 0 FROM decks d WHERE d.id = ?1
  UNION ALL
  SELECT child.id,
    CASE WHEN t.in_hidden_sub_deck = 1 OR child.is_hidden = 1 THEN 1 ELSE 0 END,
    t.sort_path || '/' || child.created_at || ' ' || child.id,
    t.depth + 1
  FROM decks child JOIN tree t ON child.parent_id = t.id
  WHERE t.depth < 64
),
-- Each deck once, at its shallowest occurrence: a parent cycle (concurrent
-- moves) would repeat decks in tree until the depth cap, and list their
-- cards several times. SQLite takes the bare columns from the MIN(depth) row.
tree_decks(id, in_hidden_sub_deck, sort_path, depth) AS MATERIALIZED (
  SELECT id, in_hidden_sub_deck, sort_path, MIN(depth) FROM tree GROUP BY id
)
SELECT id, in_hidden_sub_deck FROM tree_decks ORDER BY sort_path
