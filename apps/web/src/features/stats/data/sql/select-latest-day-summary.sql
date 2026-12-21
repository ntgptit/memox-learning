-- The day summary (BR-USTAT-022): the NEWEST day with a row of any install,
-- not necessarily today, with its whole-app time summed over installs and its
-- touched cards = learned + learning + repeated cards over all pairs, each
-- status united over pairs and installs (a card in two statuses counts twice,
-- a deleted card once per row, added not at all). No row when there is no day.
-- No parameters.
WITH latest(day) AS (
  SELECT MAX(day) FROM study_days
),
status_counts(card_count) AS (
  SELECT COUNT(DISTINCT c.card_id) + COUNT(*) - COUNT(c.card_id)
  FROM latest l
  JOIN study_days d ON d.day = l.day
  JOIN study_day_pair_stats p ON p.study_day_id = d.id
  JOIN study_day_cards c ON c.pair_stat_id = p.id
  WHERE c.status IN ('learning', 'learned', 'repeated')
  GROUP BY c.status
)
SELECT l.day,
  (SELECT SUM(d.total_ms) FROM study_days d WHERE d.day = l.day) AS total_ms,
  (SELECT COALESCE(SUM(card_count), 0) FROM status_counts) AS touched_card_count
FROM latest l
WHERE l.day IS NOT NULL
