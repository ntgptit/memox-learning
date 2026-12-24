SELECT c.id,
       c.ebook_id,
       c.chapter_number,
       c.title,
       c.title_translations,
       c.page_label_range,
       c.published_revision_id,
       c.estimated_size_bytes,
       COALESCE(
         (SELECT cp.completion_pct
            FROM user_ebook_chapter_progress cp
           WHERE cp.chapter_id = c.id
           ORDER BY cp.updated_at DESC
           LIMIT 1),
         0
       ) AS completion_pct,
       (SELECT cp.read_at
          FROM user_ebook_chapter_progress cp
         WHERE cp.chapter_id = c.id
         ORDER BY cp.updated_at DESC
         LIMIT 1) AS last_read_at
  FROM ebook_chapters c
 WHERE c.ebook_id = ?1
 ORDER BY c.chapter_number ASC, c.title ASC
