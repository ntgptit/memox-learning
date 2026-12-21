-- Reading anchor and merge clock of the reading position (WBS 28.2; stories.md STY-16, STY-17).
-- char_offset and paragraph_position place the first line read; read_at is when the learner was there (device clock, clamped), so a late
-- upload of an older position loses. Learners stop writing the table directly: fc_stories_save_reading_position merges every save.
-- Rollback: grant insert, update on public.user_story_progress to authenticated; drop the three columns.

ALTER TABLE public.user_story_progress
    ADD COLUMN char_offset integer DEFAULT 0 NOT NULL,
    ADD COLUMN paragraph_position integer,
    ADD COLUMN read_at timestamp with time zone DEFAULT now() NOT NULL,
    ADD CONSTRAINT user_story_progress_char_offset_check CHECK (char_offset >= 0),
    ADD CONSTRAINT user_story_progress_paragraph_position_check CHECK (paragraph_position >= 1);

UPDATE public.user_story_progress SET read_at = updated_at;

REVOKE INSERT, UPDATE ON TABLE public.user_story_progress FROM authenticated;
DROP POLICY user_story_progress__insert__owner ON public.user_story_progress;
DROP POLICY user_story_progress__update__owner ON public.user_story_progress;

COMMENT ON TABLE public.user_story_progress IS 'Last reading position of a learner in a story (STY-12, STY-13, STY-16). Written only by fc_stories_save_reading_position: the newest read_at wins, read chapters are merged (STY-17).';
COMMENT ON COLUMN public.user_story_progress.paragraph_id IS 'Paragraph holding the first line in the reading area when the position was saved (STY-16).';
COMMENT ON COLUMN public.user_story_progress.char_offset IS 'Character of that line within the paragraph''s own text, translation left out (STY-16).';
COMMENT ON COLUMN public.user_story_progress.paragraph_position IS 'Position of that paragraph when saved, to fall back to the nearest earlier one once it is deleted (STY-16, ST10).';
COMMENT ON COLUMN public.user_story_progress.read_at IS 'When the learner was at this position (device clock, never past the server clock); the newest wins (STY-17).';
COMMENT ON COLUMN public.user_story_progress.ratio IS 'Share of the current chapter read, by characters, 0..1 (STY-19).';
