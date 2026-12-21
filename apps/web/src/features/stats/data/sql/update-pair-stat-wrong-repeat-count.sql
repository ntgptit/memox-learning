-- One answer more: adds 1 to wrong_repeat_count.
-- ?1 updated_at, ?2 pair stat id.
UPDATE study_day_pair_stats SET wrong_repeat_count = wrong_repeat_count + 1, updated_at = ?1 WHERE id = ?2
