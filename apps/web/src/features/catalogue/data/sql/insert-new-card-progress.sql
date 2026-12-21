-- ?1 id, ?2 owner_id, ?3 box_id, ?4 last_answered_at, ?5 created_at, ?6 updated_at.
INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at)
VALUES (?1, ?2, ?3, 0, 0, 0, ?4, ?5, ?6)
