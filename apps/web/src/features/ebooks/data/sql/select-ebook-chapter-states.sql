SELECT c.id,
       c.ebook_id,
       c.published_revision_id,
       COALESCE(
         (SELECT cp.completion_pct
            FROM user_ebook_chapter_progress cp
           WHERE cp.chapter_id = c.id
           ORDER BY cp.updated_at DESC
           LIMIT 1),
         0
       ) AS completion_pct
  FROM ebook_chapters c
 WHERE ?1 IS NULL OR c.ebook_id = ?1
 ORDER BY c.ebook_id ASC, c.chapter_number ASC, c.id ASC
