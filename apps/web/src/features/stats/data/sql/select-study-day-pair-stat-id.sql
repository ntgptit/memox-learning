-- ?1 study_day_id, ?2 lower_language_id, ?3 higher_language_id.
SELECT id FROM study_day_pair_stats WHERE study_day_id = ?1 AND lower_language_id = ?2 AND higher_language_id = ?3
