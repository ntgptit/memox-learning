-- ?1 id, ?2 owner_id, ?3 parent_id, ?4 first_language_id, ?5 second_language_id, ?6 first_name, ?7 second_name, ?8 author, ?9 place, ?10 note, ?11 link, ?12 created_at, ?13 updated_at,
-- ?14 illustration_key (1…30, or null for the picture the id points to; ADR 0009).
INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name,
                   author, place, note, link, is_hidden, created_at, updated_at, illustration_key)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 0, ?12, ?13, ?14)
