-- How many bytes the content of one version takes on the device (snapshot, answer keys, transcripts), or nothing when it is
-- not there. Media files are not counted. ?1 = version id.
SELECT length(CAST(c.snapshot AS BLOB)) + coalesce(length(CAST(k.keys AS BLOB)), 0) + coalesce(length(CAST(t.transcripts AS BLOB)), 0) AS bytes FROM exam_version_contents c JOIN exam_version_keys k ON k.id = c.id LEFT JOIN exam_version_transcripts t ON t.id = c.id WHERE c.id = ?1
