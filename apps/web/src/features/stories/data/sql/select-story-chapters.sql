-- The published chapters of a story in reading order. ?1 = story id.
SELECT id, story_id, position, title, word_count, first_published_at
  FROM story_chapters
 WHERE story_id = ?1
 ORDER BY position
