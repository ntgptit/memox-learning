-- Adds a story to the library. ?1 = new id, ?2 = user id, ?3 = story id, ?4 = now (ISO 8601).
INSERT INTO user_story_library (id, user_id, story_id, added_at, deleted_at, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, NULL, ?4, ?4)
