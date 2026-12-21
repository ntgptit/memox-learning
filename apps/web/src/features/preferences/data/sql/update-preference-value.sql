-- ?1 value, ?2 changed_at, ?3 updated_at, ?4 id.
UPDATE user_preferences SET value = ?1, changed_at = ?2, updated_at = ?3 WHERE id = ?4
