-- The learner's exam targets, one per format. ?1 user id.
SELECT id, format_id, target_level, target_score, exam_date, daily_minutes, updated_at
FROM exam_targets
WHERE user_id = ?1
ORDER BY updated_at DESC, id
