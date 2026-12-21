SELECT r.id
  FROM ebook_chapter_revisions r
 WHERE ?1 IS NULL OR r.ebook_id = ?1
