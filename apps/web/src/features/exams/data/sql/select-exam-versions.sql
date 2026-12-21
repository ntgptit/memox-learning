-- Every exam version on the device (stream exam_catalogue: never a trial), without its content. No parameters.
SELECT id, exam_id, version, scale_id, total_questions, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint FROM exam_versions
