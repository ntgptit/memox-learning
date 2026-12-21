-- The newest row of the learner's place in a chapter, the one a save moves (RP7).
-- ?1 = chapter id.
SELECT id
  FROM user_chapter_progress
 WHERE chapter_id = ?1
 ORDER BY read_at DESC, id DESC
 LIMIT 1
