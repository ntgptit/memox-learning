-- The smallest review interval of the learning boxes 1..7 (BR-SREM-005: reminder spacing); NULL without one.
-- No parameters.
SELECT MIN(review_interval_ms) AS smallest_ms FROM srs_boxes WHERE position BETWEEN 1 AND 7
