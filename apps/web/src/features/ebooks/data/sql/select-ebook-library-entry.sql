SELECT id, deleted_at
  FROM user_ebook_library
 WHERE ebook_id = ?1
 ORDER BY updated_at DESC
 LIMIT 1
