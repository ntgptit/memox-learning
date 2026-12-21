-- ?1 deck_id, ?2 part_of_speech_id, ?3 updated_at, ?4 id.
UPDATE cards SET deck_id = ?1, part_of_speech_id = ?2, updated_at = ?3 WHERE id = ?4
