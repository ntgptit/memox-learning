-- Answer counters and study time per day, summed over the language pairs (or one pair).
-- ?1 first day, ?2 last day (yyyy-MM-dd, inclusive), ?3 lower language id or null for every pair, ?4 higher language id.
SELECT d.day,
       SUM(p.right_count) AS rightCount, SUM(p.wrong_count) AS wrongCount,
       SUM(p.right_repeat_count) AS rightRepeatCount, SUM(p.wrong_repeat_count) AS wrongRepeatCount,
       SUM(p.learning_ms) AS learningMs, SUM(p.repeating_ms) AS repeatingMs
  FROM study_days d
  JOIN study_day_pair_stats p ON p.study_day_id = d.id
WHERE d.day BETWEEN ?1 AND ?2
  AND (?3 IS NULL OR (p.lower_language_id = ?3 AND p.higher_language_id = ?4))
GROUP BY d.day
