-- Limits of story authoring (docs/product/features/stories.md STY-06), kept in settings rather than code.
INSERT INTO public.app_settings (key, value_type, value, default_value, description, is_public) VALUES
  ('stories.max_chapters', 'number', '500', '500', 'Most chapters one story can have.', false),
  ('stories.max_paragraphs', 'number', '400', '400', 'Most blocks (paragraphs, headings, images) one chapter can have.', false),
  ('stories.max_paragraph_chars', 'number', '5000', '5000', 'Most characters in one paragraph of a story.', false),
  ('stories.max_images', 'number', '30', '30', 'Most images one chapter can have.', false)
ON CONFLICT (key) DO NOTHING;
