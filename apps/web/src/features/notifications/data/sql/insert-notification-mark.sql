-- One thing the person did in the inbox, queued for fc_notifications_apply_marks (insert-only; pending ones are read from ps_crud).
-- ?1 id, ?2 op (opened, read, read_all), ?3 notification_id (read only, else NULL), ?4 at (device time, ISO 8601),
-- ?5 seen (server updated_at of the newest version the person saw, ISO 8601, or NULL).
INSERT INTO notification_marks (id, op, notification_id, at, seen) VALUES (?1, ?2, ?3, ?4, ?5)
