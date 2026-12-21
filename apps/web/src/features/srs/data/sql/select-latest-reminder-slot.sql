-- The latest slot of a review reminder the server wrote for this account and synced to the device, at or before now
-- (design section 3.4: the device plans from the same last notification as the server). NULL without one.
-- ?1 recipient_id (the signed-in account), ?2 now (epoch ms).
SELECT MAX(CAST(json_extract(payload, '$.slot_at') AS INTEGER)) AS slot_at
FROM notifications
WHERE kind = 'srs.review_reminder' AND recipient_id = ?1 AND CAST(json_extract(payload, '$.slot_at') AS INTEGER) <= ?2
