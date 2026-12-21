-- The local days with at least one answer (learn or repeat), every install and
-- language pair, oldest first: the home page's study streak and its record. A
-- counter not synced yet is null on the device, so each one counts as 0.
-- No parameters.
SELECT DISTINCT d.day
  FROM study_days d
  JOIN study_day_pair_stats p ON p.study_day_id = d.id
 WHERE COALESCE(p.right_count, 0) + COALESCE(p.wrong_count, 0) + COALESCE(p.right_repeat_count, 0) + COALESCE(p.wrong_repeat_count, 0) > 0
 ORDER BY d.day
