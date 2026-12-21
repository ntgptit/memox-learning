-- The sides a study session shows.
-- ?1 card ids as a JSON array (jsonIds).
SELECT card_id, side, text, transcription, example FROM card_sides WHERE card_id IN (SELECT value FROM json_each(?1))
