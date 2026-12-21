-- ?1 parent_id, ?2 first_language_id, ?3 second_language_id, ?4 first_name, ?5 second_name, ?6 author, ?7 place, ?8 note, ?9 link, ?10 updated_at, ?11 id,
-- ?12 illustration_key (1…30, or null for the picture the id points to; ADR 0009).
UPDATE decks SET parent_id = ?1, first_language_id = ?2, second_language_id = ?3, first_name = ?4, second_name = ?5,
                author = ?6, place = ?7, note = ?8, link = ?9, updated_at = ?10, illustration_key = ?12
WHERE id = ?11
