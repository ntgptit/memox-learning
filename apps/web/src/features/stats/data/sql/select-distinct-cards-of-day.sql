-- How many different cards were studied on one day (Home "Today's progress"): every card with a status row (learning, learned or repeated) that day,
-- over all language pairs and installs, each card once even when it has two statuses or was answered on two devices. A deleted card (no card_id) is
-- not counted. ?1 the day key (yyyy-MM-dd, local calendar).
SELECT COUNT(DISTINCT c.card_id) AS card_count
  FROM study_days d
  JOIN study_day_pair_stats p ON p.study_day_id = d.id
  JOIN study_day_cards c ON c.pair_stat_id = p.id
 WHERE d.day = ?1
   AND c.card_id IS NOT NULL
   AND c.status IN ('learning', 'learned', 'repeated')
