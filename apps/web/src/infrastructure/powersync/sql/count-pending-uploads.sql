-- Local changes the server has not acknowledged yet (PowerSync's upload queue).
-- Device logs (client_logs), inbox marks (notification_marks) and review reminder receipts (srs_reminder_receipts_queue) wait in the same queue but are not the learner's changes:
-- they must not make the sync chip say "syncing" or the sign-out warning count them.
-- No parameters.
SELECT COUNT(*) AS pending FROM ps_crud WHERE COALESCE(json_extract(data, '$.type'), '') NOT IN ('client_logs', 'notification_marks', 'srs_reminder_receipts_queue')
