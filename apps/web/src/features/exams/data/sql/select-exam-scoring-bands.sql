-- The version scales and their levels (stream exam_catalogue). No parameters.
SELECT b.scale_id, b.level, b.min_total, s.version AS scale_version FROM exam_scoring_bands b JOIN exam_scoring_scales s ON s.id = b.scale_id
