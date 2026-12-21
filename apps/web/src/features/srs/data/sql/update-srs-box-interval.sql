-- ?1 review_interval_ms, ?2 updated_at, ?3 position, ?4 review_interval_ms.
UPDATE srs_boxes SET review_interval_ms = ?1, updated_at = ?2 WHERE position = ?3 AND review_interval_ms <> ?4
