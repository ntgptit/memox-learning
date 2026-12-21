-- The learner ebook exercise answer event as the upload sends it to fc_ebooks_record_answer_event.
-- ?1 id.
SELECT ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json, is_checked, is_correct, client_event_at, deleted_at, client_event_id
FROM user_ebook_answers
WHERE id = ?1
