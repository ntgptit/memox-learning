-- The published stories the learner opened most recently, newest first. ?1 = how many.
SELECT p.story_id
  FROM user_story_progress p
  JOIN stories s ON s.id = p.story_id
 WHERE p.chapter_id IS NOT NULL
 GROUP BY p.story_id
 ORDER BY MAX(COALESCE(p.read_at, p.updated_at)) DESC
 LIMIT ?1
