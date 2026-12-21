-- The learner's Mistake Vault entries, due first. ?1 user id.
SELECT id, exam_id, version_id, question_ref, skill, box, wrong_count, streak, next_review_at, last_wrong_at, last_reviewed_at, mastered_at, created_at, updated_at
FROM exam_mistake_vault
WHERE user_id = ?1
ORDER BY next_review_at, question_ref
