-- Every card of a deck and of all its sub-decks with both side rows stored (a
-- card whose other side has not synced yet is partial and left out, sync rule
-- 7), in tree order: the deck's own cards, then each sub-deck depth first,
-- sub-decks and cards each by created_at then id (Lexilize's list order,
-- FEAT-GAME-WORD-SELECT/Q3; ids are random, so creation order).
-- Hidden sub-decks are walked too: in_hidden_sub_deck is 1 at and below any
-- hidden sub-deck, never for the played deck itself, which no mode tests
-- (BR-WSEL-014); every session set builder, Learn included, skips those cards
-- (project choice: Lexilize's Learn takes them, BR-WSEL-006).
-- Excluded cards are returned with their flag. Progress: has_progress 0 is a
-- new card with no row (BR-SRS-037); box_position is null when the row has no
-- box or its box is gone (dangling, BR-SRS-035). completed_game_ids and
-- check_mark_sources are JSON arrays, ascending, '[]' when none.
-- sort_path is the chain of (created_at, id) from the played deck. The walk
-- stops at depth 64, as select_pair_cards and count_subtree_cards do (deepest
-- real level is 4, BR-CATM-013). CROSS JOIN keeps the decks as the outer
-- loop, so cards are searched by deck_id instead of scanned.
-- Several played decks (the root of the deck tree: every root deck of a
-- language pair) come one after the other, by created_at then id; none of
-- them is tested for hidden here, the caller leaves hidden root decks out.
-- ?1 played deck ids as a JSON array (jsonIds)
WITH RECURSIVE tree(id, in_hidden_sub_deck, sort_path, depth) AS (
  SELECT d.id, 0, d.created_at || ' ' || d.id, 0 FROM decks d WHERE d.id IN (SELECT value FROM json_each(?1))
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
SELECT c.id AS card_id, c.deck_id, c.created_at, t.in_hidden_sub_deck,
  CASE WHEN p.id IS NULL THEN 0 ELSE 1 END AS has_progress,
  b.position AS box_position, p.attempt_count, p.is_excluded, p.last_answered_at,
  (SELECT json_group_array(game_id) FROM (
    SELECT g.game_id FROM card_completed_games g WHERE g.card_id = c.id ORDER BY g.game_id
  )) AS completed_game_ids,
  (SELECT json_group_array(source) FROM (
    SELECT m.source FROM card_check_marks m WHERE m.card_id = c.id ORDER BY m.source
  )) AS check_mark_sources
FROM tree_decks t
CROSS JOIN cards c ON c.deck_id = t.id
LEFT JOIN card_progress p ON p.id = c.id
LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE EXISTS (SELECT 1 FROM card_sides s WHERE s.card_id = c.id AND s.side = 'first')
  AND EXISTS (SELECT 1 FROM card_sides s WHERE s.card_id = c.id AND s.side = 'second')
ORDER BY t.sort_path, unixepoch(c.created_at, 'subsec'), c.id
