-- Comment limits of stories (docs/product/features/stories.md STY-34, STY-36), kept in settings rather than code.
insert into public.app_settings (key, value_type, value, default_value, description, is_public) values
  ('stories.comment_rate_per_minute', 'number', '10', '10', 'Most story comments one account may post in a minute.', false),
  ('stories.comment_rate_per_day', 'number', '200', '200', 'Most story comments one account may post in a day.', false),
  ('stories.comment_report_threshold', 'number', '3', '3', 'Open reports that hide a story comment from other readers until an admin reviews it.', false);
