-- The graded exam results, newest first: when, the score and its maximum. ?1 how many results to return.
SELECT graded_at, total_score, max_score FROM exam_results WHERE max_score > 0 ORDER BY graded_at DESC LIMIT ?1
