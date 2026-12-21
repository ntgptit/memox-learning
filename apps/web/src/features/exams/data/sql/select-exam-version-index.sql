-- The questions of one version in exam order. ?1 = version id.
SELECT ref, number, skill, group_ref, type, points FROM exam_version_index WHERE version_id = ?1 ORDER BY number
