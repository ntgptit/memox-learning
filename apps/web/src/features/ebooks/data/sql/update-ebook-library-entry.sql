UPDATE user_ebook_library
   SET deleted_at = ?2,
       added_at = CASE WHEN ?2 IS NULL THEN ?3 ELSE added_at END,
       updated_at = ?3
 WHERE id = ?1
