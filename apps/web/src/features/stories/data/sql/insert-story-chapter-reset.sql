-- Queues the reset of a chapter's progress for the server (STY-20); the table is upload-only and holds nothing on the device.
-- ?1 = new id, ?2 = chapter id, ?3 = reset at (ISO 8601).
INSERT INTO story_chapter_resets (id, chapter_id, reset_at)
VALUES (?1, ?2, ?3)
