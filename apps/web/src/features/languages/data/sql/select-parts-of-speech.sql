-- Every part of speech of the local catalogue (BR-LANG-027), ascending id.
-- No parameters.
SELECT id, code, abbreviation, label_vi, label_en, is_active
FROM parts_of_speech
ORDER BY id ASC
