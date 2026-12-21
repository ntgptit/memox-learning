-- A new Mistake Vault entry in box 1, unless the learner already keeps this question. ?1 id, ?2 user, ?3 exam, ?4 version, ?5 question, ?6 skill, ?7 next review, ?8 now.
INSERT INTO exam_mistake_vault (id, user_id, exam_id, version_id, question_ref, skill, box, wrong_count, streak, next_review_at, last_wrong_at, last_reviewed_at, mastered_at, created_at, updated_at)
SELECT ?1, ?2, ?3, ?4, ?5, ?6, 1, 1, 0, ?7, ?8, NULL, NULL, ?8, ?8
WHERE NOT EXISTS (SELECT 1 FROM exam_mistake_vault WHERE user_id = ?2 AND version_id = ?4 AND question_ref = ?5)
