-- The genders one language offers (BR-LANG-027), plus the genders a card already carries that the language no longer offers (so the editor can show and clear them); ascending gender id.
-- ?1 language id (languages.id), ?2 gender ids the card carries on that side as a JSON array of strings (jsonIds), '[]' when adding a card
SELECT g.id, g.code, g.abbreviation, g.label_vi, g.label_en, g.is_active
FROM genders g
WHERE g.id IN (SELECT lg.gender_id FROM language_genders lg WHERE lg.language_id = ?1)
   OR g.id IN (SELECT value FROM json_each(?2))
ORDER BY CAST(g.id AS INTEGER) ASC
