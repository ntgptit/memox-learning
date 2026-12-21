SELECT r.id, r.chapter_id, r.document_json
  FROM ebook_chapter_revisions r
  JOIN ebook_chapters c ON c.published_revision_id = r.id
 WHERE (?1 IS NULL OR c.ebook_id = ?1)
