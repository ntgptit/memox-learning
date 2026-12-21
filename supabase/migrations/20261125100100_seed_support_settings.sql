-- Settings of the support chat (docs/product/features/support-chat.md section 8). Switched off until the owner turns it on.
INSERT INTO public.app_settings (key, value_type, value, default_value, description, is_public) VALUES
  ('support.enabled', 'boolean', 'false', 'false', 'Show the support chat to learners.', true),
  ('support.reply_hint', 'string', '""', '""', 'Sentence that tells learners how soon the team answers; empty uses the built-in text.', true),
  ('support.rate_per_minute', 'number', '20', '20', 'Most messages one learner can send to support in a minute.', false),
  ('support.rate_per_day', 'number', '200', '200', 'Most messages one learner can send to support in a day.', false),
  ('support.auto_close_days', 'number', '7', '7', 'Days a conversation waits for the learner before it closes by itself.', false),
  ('support.retention_days', 'number', '365', '365', 'Days a closed conversation is kept before it is deleted.', false)
ON CONFLICT (key) DO NOTHING;
