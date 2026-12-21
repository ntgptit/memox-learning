-- ?1 id.
SELECT box_id, attempt_count, success_count, is_excluded, last_answered_at FROM card_progress WHERE id = ?1
