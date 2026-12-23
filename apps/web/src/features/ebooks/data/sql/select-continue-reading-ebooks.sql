WITH progress_events AS (
  SELECT bp.ebook_id,
         bp.chapter_id,
         COALESCE(bp.read_at, bp.updated_at) AS read_stamp,
         '2:' || bp.id AS row_id
    FROM user_ebook_book_progress bp
    JOIN ebook_chapters vc ON vc.id = bp.chapter_id AND vc.ebook_id = bp.ebook_id AND vc.published_revision_id IS NOT NULL
  UNION ALL
  SELECT cp.ebook_id,
         cp.chapter_id,
         COALESCE(cp.read_at, cp.updated_at) AS read_stamp,
         '1:' || cp.id AS row_id
    FROM user_ebook_chapter_progress cp
    JOIN ebook_chapters vc ON vc.id = cp.chapter_id AND vc.ebook_id = cp.ebook_id AND vc.published_revision_id IS NOT NULL
),
chapter_completion AS (
  SELECT c.ebook_id,
         COALESCE((SELECT cp.completion_pct FROM user_ebook_chapter_progress cp WHERE cp.chapter_id = c.id), 0) AS completion_pct
    FROM ebook_chapters c
),
chapter_stats AS (
  SELECT cc.ebook_id,
         COUNT(*) AS total_chapters,
         SUM(CASE WHEN cc.completion_pct >= 100 THEN 1 ELSE 0 END) AS completed_chapters,
         AVG(MIN(100, MAX(0, cc.completion_pct))) AS average_pct
    FROM chapter_completion cc
   GROUP BY cc.ebook_id
)
SELECT e.id AS ebook_id,
       e.title,
       COALESCE(s.title, '') AS series_title,
       e.level,
       e.cover_media_id,
       c.id AS chapter_id,
       c.chapter_number,
       c.title AS chapter_title,
       st.total_chapters AS chapter_count,
       CASE
         WHEN st.completed_chapters >= st.total_chapters THEN 100
         ELSE MIN(99, CAST(ROUND(st.average_pct) AS INTEGER))
       END AS completion_pct,
       CASE WHEN st.completed_chapters >= st.total_chapters THEN 1 ELSE 0 END AS is_finished,
       p.read_stamp,
       (SELECT fc.id
          FROM ebook_chapters fc
         WHERE fc.ebook_id = e.id
         ORDER BY CASE WHEN fc.published_revision_id IS NULL THEN 1 ELSE 0 END ASC, fc.chapter_number ASC, fc.title ASC
         LIMIT 1) AS first_chapter_id
  FROM progress_events p
  JOIN ebooks e ON e.id = p.ebook_id
  JOIN ebook_chapters c ON c.id = p.chapter_id AND c.ebook_id = e.id
  JOIN chapter_stats st ON st.ebook_id = e.id
  LEFT JOIN ebook_series s ON s.id = e.series_id
 WHERE NOT EXISTS (
   SELECT 1
     FROM progress_events q
    WHERE q.ebook_id = p.ebook_id
      AND (q.read_stamp > p.read_stamp
           OR (q.read_stamp = p.read_stamp AND q.row_id > p.row_id))
 )
 ORDER BY p.read_stamp DESC, e.id ASC
 LIMIT ?1
