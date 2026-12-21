-- One local exam target, as fc_exams_save_target takes it. ?1 target id.
SELECT id, format_id, target_level, target_score, exam_date, daily_minutes, updated_at FROM exam_targets WHERE id = ?1
