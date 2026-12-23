WITH resume_events AS (
  SELECT bp.ebook_id,
         bp.chapter_id,
         COALESCE(bp.read_at, bp.updated_at) AS read_stamp,
         2 AS source_rank
    FROM user_ebook_book_progress bp
    JOIN ebook_chapters vc ON vc.id = bp.chapter_id AND vc.ebook_id = bp.ebook_id AND vc.published_revision_id IS NOT NULL
  UNION ALL
  SELECT cp.ebook_id,
         cp.chapter_id,
         COALESCE(cp.read_at, cp.updated_at) AS read_stamp,
         1 AS source_rank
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
SELECT e.id,
       e.series_id,
       COALESCE(s.title, '') AS series_title,
       e.slug,
       e.title,
       e.level,
       e.template_key,
       e.fidelity_tier,
       e.source_language_id,
       e.cover_media_id,
       (SELECT COUNT(*) FROM ebook_chapters c WHERE c.ebook_id = e.id) AS chapter_count,
       EXISTS (SELECT 1 FROM user_ebook_library l WHERE l.ebook_id = e.id AND l.deleted_at IS NULL) AS in_library,
       (SELECT ev.chapter_id
          FROM resume_events ev
         WHERE ev.ebook_id = e.id
         ORDER BY ev.read_stamp DESC, ev.source_rank DESC, ev.chapter_id DESC
         LIMIT 1) AS last_chapter_id,
       (SELECT ev.read_stamp
          FROM resume_events ev
         WHERE ev.ebook_id = e.id
         ORDER BY ev.read_stamp DESC, ev.source_rank DESC, ev.chapter_id DESC
         LIMIT 1) AS last_read_at,
       CASE
         WHEN st.total_chapters IS NULL OR st.total_chapters = 0 THEN 0
         WHEN st.completed_chapters >= st.total_chapters THEN 100
         ELSE MIN(99, CAST(ROUND(st.average_pct) AS INTEGER))
       END AS completion_pct
  FROM ebooks e
  LEFT JOIN ebook_series s ON s.id = e.series_id
  LEFT JOIN chapter_stats st ON st.ebook_id = e.id
 ORDER BY COALESCE(s.sort_order, 9999) ASC, e.title ASC
