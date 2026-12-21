-- The curated word list linked to the exam of one version, with the curated deck's language pair. ?1 version id.
SELECT c.first_text, c.second_text, c.first_example, d.first_language_id, d.second_language_id
FROM exam_versions v
JOIN exams e ON e.id = v.exam_id
JOIN curated_decks d ON d.id = e.vocabulary_deck_id
JOIN curated_cards c ON c.deck_id = d.id
WHERE v.id = ?1
ORDER BY c.position
