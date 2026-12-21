-- Which of the given cards are excluded from studying (card_progress.is_excluded = 1); a card with no progress row is not.
-- ?1 card ids as a JSON array (jsonIds).
SELECT id FROM card_progress WHERE is_excluded = 1 AND id IN (SELECT value FROM json_each(?1))
