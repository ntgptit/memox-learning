-- The ebook library row as the upload sends it to fc_ebooks_upsert_library.
-- ?1 id.
SELECT ebook_id, added_at, deleted_at
FROM user_ebook_library
WHERE id = ?1
