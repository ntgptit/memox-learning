-- Every row of the local languages catalogue (BR-LANG-001), read by table name: the catalogue setup writes it.
-- Ascending id, Lexilize's enum order for shared three-letter codes; the chooser filters and sorts in the domain.
-- No parameters.
SELECT id, code, iso639_3, iso639_1, name, native_name, locale, sort_group, importance, text_direction, kind, is_active
FROM languages
ORDER BY id ASC
