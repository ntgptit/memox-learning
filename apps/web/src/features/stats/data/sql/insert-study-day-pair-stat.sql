-- ?1 id, ?2 owner_id, ?3 study_day_id, ?4 lower_language_id, ?5 higher_language_id, ?6 created_at, ?7 updated_at.
INSERT INTO study_day_pair_stats
  (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count, learning_ms, repeating_ms, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, ?5, 0, 0, 0, 0, 0, 0, ?6, ?7)
