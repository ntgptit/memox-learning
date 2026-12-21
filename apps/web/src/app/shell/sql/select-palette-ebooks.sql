SELECT
  e.id,
  e.title,
  e.level,
  COALESCE(s.title, '') AS series_title,
  (SELECT COUNT(*) FROM ebook_chapters c WHERE c.ebook_id = e.id) AS chapter_count
FROM ebooks e
LEFT JOIN ebook_series s ON s.id = e.series_id
ORDER BY COALESCE(s.sort_order, 9999) ASC, e.title ASC
