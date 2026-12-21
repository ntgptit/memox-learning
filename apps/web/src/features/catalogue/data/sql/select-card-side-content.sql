-- ?1 card_id, ?2 side.
SELECT id, text, transcription, example, note FROM card_sides WHERE card_id = ?1 AND side = ?2
