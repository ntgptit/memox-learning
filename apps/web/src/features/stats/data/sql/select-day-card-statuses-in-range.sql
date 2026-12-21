-- Cards per status and day; a card counts once per status and day, even if several devices recorded it.
-- ?1 first day, ?2 last day (yyyy-MM-dd, inclusive), ?3 lower language id or null for every pair, ?4 higher language id.
SELECT d.day, c.status, COUNT(DISTINCT c.card_id) AS count
  FROM study_day_cards c
  JOIN study_day_pair_stats p ON p.id = c.pair_stat_id
  JOIN study_days d ON d.id = p.study_day_id
WHERE d.day BETWEEN ?1 AND ?2
  AND (?3 IS NULL OR (p.lower_language_id = ?3 AND p.higher_language_id = ?4))
GROUP BY d.day, c.status
