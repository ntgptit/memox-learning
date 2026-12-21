-- Every local day with statistics, every install and language pair summed:
-- answers (learn + repeat, right + wrong) and study time (learning + repeating),
-- oldest first. The streak calendar takes its study days and day details from
-- it. A counter not synced yet is null on the device, so it counts as 0.
-- No parameters.
SELECT d.day,
       SUM(COALESCE(p.right_count, 0) + COALESCE(p.wrong_count, 0) + COALESCE(p.right_repeat_count, 0) + COALESCE(p.wrong_repeat_count, 0)) AS answers,
       SUM(COALESCE(p.learning_ms, 0) + COALESCE(p.repeating_ms, 0)) AS study_ms
  FROM study_days d
  JOIN study_day_pair_stats p ON p.study_day_id = d.id
 GROUP BY d.day
 ORDER BY d.day
