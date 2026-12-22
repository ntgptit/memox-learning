-- ?1 card id, ?2 owner_id, ?3 box_id, ?4 attempt_count, ?5 success_count, ?6 last_answered_at, ?7 created_at and updated_at.
INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?7, ?7)
