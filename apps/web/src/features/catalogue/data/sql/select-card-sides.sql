-- ?1 card_id.
SELECT id, side, text, transcription, example, note FROM card_sides WHERE card_id = ?1
