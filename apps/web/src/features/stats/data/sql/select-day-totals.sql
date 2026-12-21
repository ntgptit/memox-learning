-- ?1 day, ?2 upper bound.
SELECT day, SUM(total_ms) AS totalMs FROM study_days WHERE day BETWEEN ?1 AND ?2 GROUP BY day
