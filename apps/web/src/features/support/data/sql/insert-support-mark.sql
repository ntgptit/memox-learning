-- That the person saw the chat up to a message, queued for fc_support_apply_marks (insert-only, never read back).
-- ?1 id, ?2 op (read), ?3 through (the created_at of the newest message shown: server time, not the device clock).
INSERT INTO support_marks (id, op, through) VALUES (?1, ?2, ?3)
