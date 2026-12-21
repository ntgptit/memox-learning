-- The result of one closed local exam attempt (id = attempt id), as exam_save_attempt takes it. ?1 attempt id.
SELECT total_score, max_score, correct_count, answered_count, question_count, level, duration_ms, section_scores, detail, graded_at FROM exam_results WHERE id = ?1
