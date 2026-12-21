-- One device log record, queued for upload (client_logs is insert-only locally).
-- ?1 id, ?2 device_id, ?3 session_id, ?4 occurred_at, ?5 level, ?6 logger, ?7 message, ?8 details, ?9 context, ?10 app_version.
INSERT INTO client_logs (id, device_id, session_id, occurred_at, level, logger, message, details, context, app_version)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
