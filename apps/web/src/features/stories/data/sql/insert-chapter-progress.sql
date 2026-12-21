-- First place of the learner in a chapter (STY-16, RP7). ?1 = new id, ?2 = user id, ?3 = story id, ?4 = chapter id, ?5 = paragraph id,
-- ?6 = char offset, ?7 = paragraph position, ?8 = ratio, ?9 = read at, ?10 = now (ISO 8601).
INSERT INTO user_chapter_progress (id, user_id, story_id, chapter_id, paragraph_id, char_offset, paragraph_position, ratio, read_at, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10)
