-- One review reminder receipt, queued for fc_srs_record_reminder_receipt (insert-only; uploaded once, never synced down).
-- ?1 id, ?2 owner_id (account the device reminder belongs to, or NULL for a server notification), ?3 kind (delivered, opened),
-- ?4 at (device time, ISO 8601), ?5 trigger_due_at (epoch ms or NULL), ?6 slot_at (epoch ms or NULL),
-- ?7 notification_id (server notification id or NULL), ?8 total (cards due or NULL), ?9 decks (JSON array text or NULL).
INSERT INTO srs_reminder_receipts_queue (id, owner_id, kind, at, trigger_due_at, slot_at, notification_id, total, decks)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
