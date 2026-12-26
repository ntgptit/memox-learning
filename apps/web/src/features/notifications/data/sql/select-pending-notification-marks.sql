-- Inbox marks still waiting in PowerSync's upload queue (notification_marks is insert-only, so the queue is the only local copy).
-- Each ps_crud.data is {"op":"PUT","type":<table>,"id":..,"data":{columns}}. No parameters.
-- Pre-filter with instr() so SQLite skips parsing large JSON blobs belonging to other tables at cold start.
SELECT
  json_extract(data, '$.data.op') AS op,
  json_extract(data, '$.data.notification_id') AS notification_id,
  json_extract(data, '$.data.seen') AS seen
FROM ps_crud
WHERE instr(data, '"notification_marks"') > 0
  AND json_extract(data, '$.type') = 'notification_marks'
ORDER BY id
