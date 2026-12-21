-- Removes one exam target of the learner. ?1 id, ?2 user.
DELETE FROM exam_targets WHERE id = ?1 AND user_id = ?2
