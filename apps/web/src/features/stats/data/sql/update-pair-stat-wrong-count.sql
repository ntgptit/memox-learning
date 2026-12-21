-- One answer more: adds 1 to wrong_count.
-- ?1 updated_at, ?2 pair stat id.
UPDATE study_day_pair_stats SET wrong_count = wrong_count + 1, updated_at = ?1 WHERE id = ?2
