-- Most curated decks one story can link (docs/product/features/stories.md STY-55, STY-06), kept in settings rather than code.
insert into public.app_settings (key, value_type, value, default_value, description, is_public) values
  ('stories.max_decks', 'number', '10', '10', 'Most curated decks one story can link.', false);
