-- Which versions are on the device with their content. No parameters.
SELECT c.id AS version_id FROM exam_version_contents c JOIN exam_version_keys k ON k.id = c.id
