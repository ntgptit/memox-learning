-- ?1 card ids as a JSON array (jsonIds).
SELECT g.card_side_id, g.gender_id
  FROM card_side_genders g
  JOIN card_sides s ON s.id = g.card_side_id
WHERE s.card_id IN (SELECT value FROM json_each(?1))
