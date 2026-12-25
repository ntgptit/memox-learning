SELECT r.id, r.document_json
  FROM ebook_chapter_revisions r
 WHERE r.id IN (SELECT value FROM json_each(?1))
