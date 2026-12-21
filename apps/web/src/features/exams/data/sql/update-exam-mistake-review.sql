-- The review state of one Mistake Vault entry. ?1 id, ?2 user, ?3 box, ?4 wrong count, ?5 streak, ?6 next review, ?7 last wrong, ?8 last reviewed, ?9 mastered, ?10 updated.
UPDATE exam_mistake_vault
SET box = ?3, wrong_count = ?4, streak = ?5, next_review_at = ?6, last_wrong_at = ?7, last_reviewed_at = ?8, mastered_at = ?9, updated_at = ?10
WHERE id = ?1 AND user_id = ?2
