-- The content of one downloaded version (stream exam_content), or nothing. ?1 = version id.
SELECT c.snapshot, k.keys, t.transcripts FROM exam_version_contents c LEFT JOIN exam_version_keys k ON k.id = c.id LEFT JOIN exam_version_transcripts t ON t.id = c.id WHERE c.id = ?1
