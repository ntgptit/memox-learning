-- ?1 wrong_answer_action, ?2 updated_at, ?3 wrong_answer_action.
UPDATE srs_boxes SET wrong_answer_action = ?1, updated_at = ?2 WHERE wrong_answer_action <> ?3
