-- ?1 language_id, ?2 gender_id.
SELECT gender_id FROM language_genders WHERE language_id = ?1 AND gender_id = ?2
