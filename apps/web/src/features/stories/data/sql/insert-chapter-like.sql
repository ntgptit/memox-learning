-- Likes a chapter (STY-20). ?1 = new id, ?2 = user id, ?3 = story id, ?4 = chapter id, ?5 = now (ISO 8601).
INSERT INTO story_chapter_likes (id, user_id, story_id, chapter_id, deleted_at, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, NULL, ?5, ?5)
