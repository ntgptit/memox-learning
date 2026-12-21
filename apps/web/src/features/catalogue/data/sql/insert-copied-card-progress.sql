-- ?1 id, ?2 owner_id, ?3 box_id, ?4 attempt_count, ?5 success_count, ?6 is_excluded, ?7 last_answered_at, ?8 created_at, ?9 updated_at.
INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
