-- When the signed-in person last opened the inbox (one row per person, none before the first opening). No parameters.
SELECT last_opened_at FROM notification_state LIMIT 1
