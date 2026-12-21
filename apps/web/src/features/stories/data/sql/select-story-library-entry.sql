-- The library row of a story, removed or not. ?1 = story id.
SELECT id, deleted_at
  FROM user_story_library
 WHERE story_id = ?1
