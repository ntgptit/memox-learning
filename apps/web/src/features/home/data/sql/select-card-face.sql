-- The front of a card as a study card of the Học page shows it (S05b): its word, transcription, language of the deck's first side, and optional second-side meaning for desktop peek.
-- ?1 = card id.
SELECT s.text, s.transcription, l.code AS lang,
       (SELECT m.text FROM card_sides m WHERE m.card_id = c.id AND m.side = 'second') AS meaning, l2.code AS meaning_lang
  FROM card_sides s
  JOIN cards c ON c.id = s.card_id
  JOIN decks d ON d.id = c.deck_id
  LEFT JOIN languages l ON l.id = d.first_language_id
  LEFT JOIN languages l2 ON l2.id = d.second_language_id
 WHERE s.card_id = ?1
   AND s.side = 'first'
 LIMIT 1
