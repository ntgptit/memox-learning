-- Changes one exam target of the learner. ?1 id, ?2 user, ?3 level, ?4 score, ?5 exam date, ?6 daily minutes, ?7 now.
UPDATE exam_targets
SET target_level = ?3, target_score = ?4, exam_date = ?5, daily_minutes = ?6, updated_at = ?7
WHERE id = ?1 AND user_id = ?2
