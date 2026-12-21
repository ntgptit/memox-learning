-- The stories in the learner's library: their content is kept on this device (stories.md ST8).
SELECT story_id
  FROM user_story_library
 WHERE deleted_at IS NULL
