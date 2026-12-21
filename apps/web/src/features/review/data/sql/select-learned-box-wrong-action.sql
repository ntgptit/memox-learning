-- What a wrong answer does to a card in the learned box (srs_boxes.wrong_answer_action of position 100): Check applies it, and the
-- first-time dialog of Check says it (BR-GSES-007). No parameters.
SELECT wrong_answer_action FROM srs_boxes WHERE position = 100
