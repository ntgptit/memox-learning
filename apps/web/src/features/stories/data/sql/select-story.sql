-- One published story, in the shape of select-story-catalogue.sql. ?1 = story id.
SELECT s.id, s.title, s.description, s.cover_asset_id, s.illustration_key, s.text_language_id, s.level_tag_id, s.is_learnable,
       s.is_completed, s.first_published_at, s.updated_at,
       (SELECT COUNT(*) FROM story_chapters c WHERE c.story_id = s.id) AS chapter_count,
       (SELECT json_group_array(t.tag_id) FROM story_tags t WHERE t.story_id = s.id) AS tag_ids,
       EXISTS (SELECT 1 FROM user_story_library l WHERE l.story_id = s.id AND l.deleted_at IS NULL) AS in_library,
       (SELECT st.like_count FROM story_stats st WHERE st.id = s.id) AS like_count
  FROM stories s
 WHERE s.id = ?1
