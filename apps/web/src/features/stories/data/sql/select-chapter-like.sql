-- The learner's like row of a chapter, withdrawn or not (STY-20). ?1 = chapter id.
SELECT id, deleted_at
  FROM story_chapter_likes
 WHERE chapter_id = ?1
