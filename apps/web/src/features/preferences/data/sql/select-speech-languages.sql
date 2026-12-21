-- No parameters.
SELECT DISTINCT l.code AS code, l.name AS name FROM languages l
WHERE l.id IN (SELECT first_language_id FROM decks UNION SELECT second_language_id FROM decks)
ORDER BY l.name
