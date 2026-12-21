-- ?1 text, ?2 transcription, ?3 example, ?4 note, ?5 updated_at, ?6 id.
UPDATE card_sides SET text = ?1, transcription = ?2, example = ?3, note = ?4, updated_at = ?5 WHERE id = ?6
