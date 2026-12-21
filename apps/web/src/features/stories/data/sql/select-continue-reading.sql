-- "Đọc tiếp" on the Học page (BUSINESS_RULES §6f): the stories in the learner's library with a reading position in a published chapter,
-- most recently read first, with what their cover shows. ?1 = how many.
SELECT s.id AS story_id, s.title, s.cover_asset_id, s.illustration_key, l.code AS text_language_code, t.name AS level_name,
       p.chapter_id, p.ratio, p.read_chapter_ids, COALESCE(p.read_at, p.updated_at) AS read_at,
       (SELECT COUNT(*) FROM story_chapters c WHERE c.story_id = s.id AND c.position <= cur.position) AS chapter_number,
       (SELECT COUNT(*) FROM story_chapters c WHERE c.story_id = s.id) AS chapter_count,
       (SELECT c.id FROM story_chapters c WHERE c.story_id = s.id ORDER BY c.position DESC LIMIT 1) AS last_chapter_id
  FROM user_story_progress p
  JOIN stories s ON s.id = p.story_id
  JOIN story_chapters cur ON cur.id = p.chapter_id AND cur.story_id = s.id
  LEFT JOIN languages l ON l.id = s.text_language_id
  LEFT JOIN content_tags t ON t.id = s.level_tag_id
 WHERE EXISTS (SELECT 1 FROM user_story_library lib WHERE lib.story_id = s.id AND lib.deleted_at IS NULL)
   AND NOT EXISTS (SELECT 1 FROM user_story_progress q
                    WHERE q.story_id = p.story_id
                      AND (COALESCE(q.read_at, q.updated_at) > COALESCE(p.read_at, p.updated_at)
                           OR (COALESCE(q.read_at, q.updated_at) = COALESCE(p.read_at, p.updated_at) AND q.id > p.id)))
 ORDER BY COALESCE(p.read_at, p.updated_at) DESC, s.id
 LIMIT ?1
