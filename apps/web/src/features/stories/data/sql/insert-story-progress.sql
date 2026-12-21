-- First reading position in a story (STY-16). ?1 = new id, ?2 = user id, ?3 = story id, ?4 = chapter id, ?5 = paragraph id,
-- ?6 = char offset, ?7 = paragraph position, ?8 = ratio, ?9 = read chapter ids (JSON array text), ?10 = read at, ?11 = now (ISO 8601).
INSERT INTO user_story_progress (id, user_id, story_id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_chapter_ids, read_at, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)
