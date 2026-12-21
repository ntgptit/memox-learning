-- ?1 card ids as a JSON array (jsonIds).
SELECT id, card_id, side, text, transcription, example, note FROM card_sides WHERE card_id IN (SELECT value FROM json_each(?1))
