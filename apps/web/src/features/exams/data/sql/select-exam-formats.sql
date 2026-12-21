-- The exam formats on the device (stream global_exam_catalogue: all of them, an inactive one only stops new exams). No parameters.
SELECT id, code, delivery, name FROM exam_formats ORDER BY code, delivery
