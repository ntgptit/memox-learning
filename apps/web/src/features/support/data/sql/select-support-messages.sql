-- The newest ?1 messages of the conversation, oldest first (the person scrolls up for older ones, SUP-12). ?1 = how many.
SELECT id, conversation_id, user_id, sender_kind, sender_name, body, system_event, hidden_at, created_at
  FROM (
    SELECT id, conversation_id, user_id, sender_kind, sender_name, body, system_event, hidden_at, created_at
      FROM support_messages
     ORDER BY created_at DESC, id DESC
     LIMIT ?1
  )
 ORDER BY created_at, id
