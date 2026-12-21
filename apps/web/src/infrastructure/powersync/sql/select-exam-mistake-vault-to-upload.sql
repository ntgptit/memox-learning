-- One local Mistake Vault entry, as fc_exams_upsert_mistake_vault takes it (the server derives exam_id and skill). ?1 entry id.
SELECT id, version_id, question_ref, box, wrong_count, streak, next_review_at, last_wrong_at, last_reviewed_at, mastered_at, created_at, updated_at FROM exam_mistake_vault WHERE id = ?1
