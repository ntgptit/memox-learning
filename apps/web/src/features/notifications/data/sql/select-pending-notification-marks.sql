-- Inbox marks still waiting in PowerSync's upload queue (notification_marks is insert-only, so the queue is the only local copy).
-- Each ps_crud.data is {"op":"PUT","type":<table>,"id":..,"data":{columns}}. No parameters.
SELECT
  json_extract(data, '$.data.op') AS op,
  json_extract(data, '$.data.notification_id') AS notification_id,
  json_extract(data, '$.data.seen') AS seen
FROM ps_crud
WHERE json_extract(data, '$.type') = 'notification_marks'
ORDER BY id
