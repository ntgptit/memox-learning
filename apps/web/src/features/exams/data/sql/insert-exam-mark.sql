-- Adds a bookmark or note (PowerSync views take no ON CONFLICT). ?1 id (user:version:question), ?2 user, ?3 version, ?4 question ref, ?5 bookmarked, ?6 note, ?7 updated_at.
INSERT INTO exam_question_marks (id, user_id, version_id, question_ref, bookmarked, note, updated_at)
SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
WHERE NOT EXISTS (SELECT 1 FROM exam_question_marks WHERE id = ?1)
