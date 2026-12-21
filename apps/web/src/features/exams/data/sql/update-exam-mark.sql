-- Changes a bookmark or note. ?1 id, ?2 bookmarked, ?3 note, ?4 updated_at.
UPDATE exam_question_marks SET bookmarked = ?2, note = ?3, updated_at = ?4 WHERE id = ?1
