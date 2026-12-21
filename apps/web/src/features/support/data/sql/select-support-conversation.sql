-- The support conversation of the signed-in person (one row, none before the first message). No parameters.
SELECT id, user_id, status, last_message_at, last_message_by, user_read_at, agent_read_at, blocked_until, closed_at, updated_at
  FROM support_conversations
 LIMIT 1
