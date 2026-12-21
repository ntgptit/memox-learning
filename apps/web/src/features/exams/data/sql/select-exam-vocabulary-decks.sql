-- The word list of each exam, while its curated deck is published (stream curated_library). No parameters.
SELECT e.id AS exam_id, d.id AS deck_id FROM exams e JOIN curated_decks d ON d.id = e.vocabulary_deck_id
