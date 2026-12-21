-- The content tags the published stories on this device use (their level and their genres), for the filters and the story page.
SELECT t.id, t.kind, t.name
  FROM content_tags t
 WHERE t.id IN (SELECT s.level_tag_id FROM stories s WHERE s.level_tag_id IS NOT NULL)
    OR t.id IN (SELECT st.tag_id FROM story_tags st)
 ORDER BY t.kind, t.sort_order, t.name
