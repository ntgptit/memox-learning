-- Only rows whose flag changes are written, so an unchanged card queues no upload.
-- ?1 is_excluded (0 or 1), ?2 updated_at, ?3 card ids as a JSON array (jsonIds).
UPDATE card_progress SET is_excluded = ?1, updated_at = ?2 WHERE id IN (SELECT value FROM json_each(?3)) AND is_excluded <> ?1
