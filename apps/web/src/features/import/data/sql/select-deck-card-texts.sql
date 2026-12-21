-- ?1 deck_id.
SELECT a.text AS first_text,b.text AS second_text FROM cards c JOIN card_sides a ON a.card_id=c.id AND a.side='first' JOIN card_sides b ON b.card_id=c.id AND b.side='second' WHERE c.deck_id=?1 ORDER BY c.created_at,c.id
