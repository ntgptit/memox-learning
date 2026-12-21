SELECT id, slug, title, description, language_id, cover_media_id, sort_order
  FROM ebook_series
 ORDER BY sort_order ASC, title ASC
