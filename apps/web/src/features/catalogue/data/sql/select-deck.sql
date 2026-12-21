-- One deck, else no row. The language slots are the row's own, unsorted.
-- ?1 id
SELECT id, parent_id, first_language_id, second_language_id, first_name, second_name,
  author, place, note, link, is_hidden, illustration_key, created_at, updated_at
FROM decks
WHERE id = ?1
