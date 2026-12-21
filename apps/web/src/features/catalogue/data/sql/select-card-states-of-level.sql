-- The learning state of every card of the decks of one level (the decks directly under a parent, null for the roots, and all their
-- sub-decks), for the counts and progress of the deck list: the cards of the other branches are not read. Same columns as
-- select-card-states-for-summaries.sql. The depth cap stops a corrupt local parent cycle from looping.
-- ?1 parent deck id, or null for the root decks
WITH RECURSIVE level(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.parent_id IS ?1
  UNION
  SELECT child.id, l.depth + 1 FROM decks child JOIN level l ON child.parent_id = l.id
  WHERE l.depth < 64
)
SELECT c.id AS card_id, c.deck_id, p.id AS progress_id, p.is_excluded, p.last_answered_at, b.position, b.review_interval_ms, b.progress_percent, c.created_at
FROM cards c
LEFT JOIN card_progress p ON p.id = c.id
LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.deck_id IN (SELECT id FROM level)
