-- One local bookmark and note on an exam question (id = user:version:question), as exam_set_mark takes it. ?1 mark id.
SELECT version_id, question_ref, bookmarked, note FROM exam_question_marks WHERE id = ?1
