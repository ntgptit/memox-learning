-- Cards of the decks past Box 0 (learning or learned); a card with no box counts as new.
-- ?1 deck ids as a JSON array (jsonIds).
SELECT count(*) AS count
  FROM cards c
  JOIN card_progress p ON p.id = c.id
  JOIN srs_boxes b ON b.id = p.box_id
WHERE c.deck_id IN (SELECT value FROM json_each(?1)) AND b.position > 0
