-- ?1 deck_id, ?2 most rows (-1: no limit). The cards of the deck AND of every sub-deck below it, at every level, oldest first, with the box position and
-- progress of select-deck-card-rows.sql. A hidden sub-deck is left out with its whole branch (BR-CAT-03); the deck asked for is read even when hidden.
-- The depth cap stops a corrupt local parent cycle from looping (the deepest real level is 4, BR-CATM-013).
WITH RECURSIVE branch(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.id = ?1
  UNION
  SELECT child.id, b.depth + 1 FROM decks child JOIN branch b ON child.parent_id = b.id
  WHERE b.depth < 64 AND child.is_hidden = 0
)
SELECT c.id, c.deck_id, c.part_of_speech_id, c.created_at, c.updated_at, b.position, p.is_excluded, p.id AS progress_id, p.last_answered_at, b.review_interval_ms
  FROM cards c
  LEFT JOIN card_progress p ON p.id = c.id
  LEFT JOIN srs_boxes b ON b.id = p.box_id
WHERE c.deck_id IN (SELECT id FROM branch)
ORDER BY c.created_at, c.id
LIMIT ?2
