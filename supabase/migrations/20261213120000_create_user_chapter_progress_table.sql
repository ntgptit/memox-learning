-- Reading place of a learner in each chapter (WBS 28.8; docs/product/features/stories.md STY-12, STY-16, STY-17, AC-ST24; plan RP7).
-- user_story_progress keeps the story's last chapter and read chapters; this table keeps where the learner stopped in every chapter,
-- so reading another chapter no longer erases it. Written only by fc_stories_save_chapter_position (newest read_at wins), synced in
-- stream user_stories.
-- Rollback plan: alter publication powersync drop table public.user_chapter_progress (after the sync config stops selecting it), then
-- drop table public.user_chapter_progress.
CREATE TABLE public.user_chapter_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    story_id uuid NOT NULL,
    chapter_id uuid NOT NULL,
    paragraph_id uuid,
    char_offset integer DEFAULT 0 NOT NULL,
    paragraph_position integer,
    ratio double precision DEFAULT 0 NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_chapter_progress_pkey PRIMARY KEY (id),
    CONSTRAINT user_chapter_progress_user_id_chapter_id_key UNIQUE (user_id, chapter_id),
    CONSTRAINT user_chapter_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT user_chapter_progress_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT user_chapter_progress_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.story_chapters (id) ON DELETE CASCADE,
    CONSTRAINT user_chapter_progress_paragraph_id_fkey FOREIGN KEY (paragraph_id) REFERENCES public.story_paragraphs (id) ON DELETE SET NULL,
    CONSTRAINT user_chapter_progress_char_offset_check CHECK (char_offset >= 0),
    CONSTRAINT user_chapter_progress_paragraph_position_check CHECK (paragraph_position >= 1),
    CONSTRAINT user_chapter_progress_ratio_check CHECK (ratio >= 0 AND ratio <= 1)
);

COMMENT ON TABLE public.user_chapter_progress IS 'Where a learner stopped in a chapter, one row per learner and chapter (STY-12, AC-ST24). Written only by fc_stories_save_chapter_position: the newest read_at wins (STY-17).';
COMMENT ON COLUMN public.user_chapter_progress.story_id IS 'The chapter''s story, set by the server.';
COMMENT ON COLUMN public.user_chapter_progress.paragraph_id IS 'Paragraph holding the first line in the reading area when the place was saved (STY-16).';
COMMENT ON COLUMN public.user_chapter_progress.char_offset IS 'Character of that line within the paragraph''s own text, translation left out (STY-16).';
COMMENT ON COLUMN public.user_chapter_progress.paragraph_position IS 'Position of that paragraph when saved, to fall back to the nearest earlier one once it is deleted (STY-16, ST10).';
COMMENT ON COLUMN public.user_chapter_progress.ratio IS 'Share of the chapter read, by characters, 0..1 (STY-19).';
COMMENT ON COLUMN public.user_chapter_progress.read_at IS 'When the learner was at this place (device clock, never past the server clock); the newest wins (STY-17).';

CREATE INDEX idx_user_chapter_progress__story_id ON public.user_chapter_progress USING btree (story_id);
CREATE INDEX idx_user_chapter_progress__chapter_id ON public.user_chapter_progress USING btree (chapter_id);
CREATE INDEX idx_user_chapter_progress__paragraph_id ON public.user_chapter_progress USING btree (paragraph_id) WHERE paragraph_id IS NOT NULL;

CREATE TRIGGER trg_user_chapter_progress__before_update BEFORE UPDATE ON public.user_chapter_progress
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

ALTER TABLE public.user_chapter_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_chapter_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_chapter_progress TO authenticated;

CREATE POLICY user_chapter_progress__select__owner ON public.user_chapter_progress FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));

alter publication powersync add table public.user_chapter_progress;

do $$
declare
  v_role name;
begin
  for v_role in select r.rolname from pg_roles r where r.rolname like 'powersync\_%' loop
    execute format('grant select on table public.user_chapter_progress to %I', v_role);
  end loop;
end;
$$;
