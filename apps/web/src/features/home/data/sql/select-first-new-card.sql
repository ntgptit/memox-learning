-- The next new card of a deck's study scope (the deck and its visible sub-decks, BR-CAT-01): the oldest card in the new box that is not
-- excluded, a tie going to the lower id (the order of the deck list's cover, catalogue deck-summary.ts).
-- ?1 = deck id, ?2 = position of the new box (SRS_NEW_POSITION).
-- The depth cap stops a corrupt local parent cycle from looping (deepest real level is 4, BR-CATM-013).
WITH RECURSIVE branch(id, depth) AS (
  SELECT d.id, 0 FROM decks d WHERE d.id = ?1
  UNION ALL
  SELECT child.id, b.depth + 1 FROM decks child JOIN branch b ON child.parent_id = b.id WHERE b.depth < 8 AND COALESCE(child.is_hidden, 0) = 0
)
SELECT c.id
  FROM branch b
  JOIN cards c ON c.deck_id = b.id
  JOIN card_progress p ON p.id = c.id
  JOIN srs_boxes x ON x.id = p.box_id
 WHERE x.position = ?2
   AND COALESCE(p.is_excluded, 0) = 0
 ORDER BY c.created_at, c.id
 LIMIT 1
