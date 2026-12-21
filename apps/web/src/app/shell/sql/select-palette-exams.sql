SELECT
  exam_id,
  exam,
  format,
  total_questions
FROM exam_versions
WHERE unpublished_at IS NULL
ORDER BY published_at DESC
