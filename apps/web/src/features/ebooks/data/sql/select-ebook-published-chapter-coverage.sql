SELECT COUNT(c.id) AS published_chapters,
       COUNT(r.id) AS local_revisions
  FROM ebook_chapters c
  LEFT JOIN ebook_chapter_revisions r ON r.id = c.published_revision_id
 WHERE c.ebook_id = ?1
   AND c.published_revision_id IS NOT NULL
