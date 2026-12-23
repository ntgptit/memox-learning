-- When the learner reset a chapter (docs/product/features/stories.md STY-20). Server only: the sync config and the client schema do not
-- select it, so neither changes with this migration.
-- Rollback plan: restore fc_stories_save_reading_position from the migration before this one, drop
-- fc_stories_reset_chapter_progress, then alter table public.user_chapter_progress drop column reset_at.
ALTER TABLE public.user_chapter_progress ADD COLUMN reset_at timestamp with time zone;

COMMENT ON COLUMN public.user_chapter_progress.reset_at IS 'When the learner last reset the chapter (device clock, never past the server clock); the chapter counts as read again only with a read_at after it (STY-20). Written only by fc_stories_reset_chapter_progress; not synced.';
