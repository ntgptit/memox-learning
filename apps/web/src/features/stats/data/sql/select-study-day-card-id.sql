-- ?1 pair_stat_id, ?2 card_id, ?3 status.
SELECT id FROM study_day_cards WHERE pair_stat_id = ?1 AND card_id = ?2 AND status = ?3
