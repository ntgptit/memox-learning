SELECT
  id,
  title,
  description
FROM stories
ORDER BY first_published_at DESC, title ASC
