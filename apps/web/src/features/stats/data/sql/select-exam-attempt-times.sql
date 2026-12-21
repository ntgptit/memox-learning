-- When the learner worked on exam attempts (started, last answered, submitted),
-- UTC timestamps, one row per attempt: a day with any of them is a study day
-- of the streak (BUSINESS_RULES §6f). Admin trials never reach the device
-- (sync rules keep trial = false). No parameters.
SELECT started_at, last_activity_at, submitted_at FROM exam_attempts
