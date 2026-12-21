-- One answer more: adds 1 to right_repeat_count.
-- ?1 updated_at, ?2 pair stat id.
UPDATE study_day_pair_stats SET right_repeat_count = right_repeat_count + 1, updated_at = ?1 WHERE id = ?2
