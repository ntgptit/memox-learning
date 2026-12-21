-- Marks a card as played by Auto play, once: the client tables carry no unique index, so the guard is in the statement.
-- ?1 id, ?2 owner_id, ?3 card_id, ?4 timestamp (created_at and updated_at).
INSERT INTO card_check_marks (id, owner_id, card_id, source, created_at, updated_at)
SELECT ?1, ?2, ?3, 'auto_play', ?4, ?4
WHERE NOT EXISTS (SELECT 1 FROM card_check_marks WHERE card_id = ?3 AND source = 'auto_play')
