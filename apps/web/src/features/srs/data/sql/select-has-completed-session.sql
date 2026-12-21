-- 1 once any study session of the account has been completed, on any device (WBS-SRS-INT-003: the notification
-- permission is asked after the first completed session, when there are cards to remind of). No parameters.
SELECT EXISTS (SELECT 1 FROM study_sessions WHERE completed_at IS NOT NULL) AS has_completed
