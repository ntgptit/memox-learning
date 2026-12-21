-- The learning state of every card of one deck and of all its sub-decks, for the counts and progress on the deck's page: the cards of
-- the other branches are not read. Same columns as select-card-states-for-summaries.sql. The depth cap stops a corrupt local parent
-- cycle from looping.
-- ?1 deck id
WITH RECURSIVE branch(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.id = ?1
  UNION
  SELECT child.id, b.depth + 1 FROM decks child JOIN branch b ON child.parent_id = b.id
  WHERE b.depth < 64
)
SELECT c.id AS card_id, c.deck_id, p.id AS progress_id, p.is_excluded, p.last_answered_at, b.position, b.review_interval_ms, b.progress_percent, c.created_at
FROM cards c
LEFT JOIN card_progress p ON p.id = c.id
LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.deck_id IN (SELECT id FROM branch)
