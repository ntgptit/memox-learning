-- Every deck, by name. No parameters.
SELECT id, parent_id, first_language_id, second_language_id, first_name, second_name,
  author, place, note, link, is_hidden, illustration_key, created_at, updated_at
FROM decks
ORDER BY first_name, second_name
