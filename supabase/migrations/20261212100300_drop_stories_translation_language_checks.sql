-- The translation languages moved to story_translation_languages; fc_stories_save_story checks them there (WBS 25.1; STY-70).
-- Rollback plan: add back stories_translation_language_check and stories_learnable_translation_check (as in
-- 20261206100000_create_stories_tables.sql) after setting translation_language_id from position 1 of story_translation_languages.
alter table public.stories drop constraint stories_translation_language_check;
alter table public.stories drop constraint stories_learnable_translation_check;
comment on column public.stories.translation_language_id is 'No longer written: the translation languages are in story_translation_languages; dropped in WBS 25.8.';
