-- A new exam target, unless the learner already has one for this format. ?1 id, ?2 user, ?3 format, ?4 level, ?5 score, ?6 exam date, ?7 daily minutes, ?8 now.
INSERT INTO exam_targets (id, user_id, format_id, target_level, target_score, exam_date, daily_minutes, updated_at)
SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8
WHERE NOT EXISTS (SELECT 1 FROM exam_targets WHERE user_id = ?2 AND format_id = ?3)
