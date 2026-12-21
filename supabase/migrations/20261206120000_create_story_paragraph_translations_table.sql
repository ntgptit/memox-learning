-- Parallel translation of a story's text paragraphs (WBS 21.7; docs/product/features/stories.md STY-50, STY-51, section 8).
-- Rollback plan: alter publication powersync drop table public.story_paragraph_translations (after the sync config stops selecting it),
-- then drop table public.story_paragraph_translations (nothing references it).
CREATE TABLE public.story_paragraph_translations (
    paragraph_id uuid NOT NULL,
    chapter_id uuid NOT NULL,
    body text NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_paragraph_translations_pkey PRIMARY KEY (paragraph_id),
    CONSTRAINT story_paragraph_translations_paragraph_id_fkey FOREIGN KEY (paragraph_id) REFERENCES public.story_paragraphs (id) ON DELETE CASCADE,
    CONSTRAINT story_paragraph_translations_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.story_chapters (id) ON DELETE CASCADE,
    CONSTRAINT story_paragraph_translations_body_check CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000)
);

CREATE INDEX idx_story_paragraph_translations__chapter_id ON public.story_paragraph_translations USING btree (chapter_id);

CREATE TRIGGER trg_story_paragraph_translations__before_update BEFORE UPDATE ON public.story_paragraph_translations
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

-- Written only by fc_stories_save_chapter_content; learners read the translations of published chapters, as they read the paragraphs.
ALTER TABLE public.story_paragraph_translations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.story_paragraph_translations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.story_paragraph_translations TO authenticated;
CREATE POLICY story_paragraph_translations__select__published ON public.story_paragraph_translations FOR SELECT TO authenticated
    USING (deleted_at IS NULL AND EXISTS (
        SELECT 1 FROM public.story_paragraphs p JOIN public.story_chapters c ON c.id = p.chapter_id JOIN public.stories s ON s.id = c.story_id
        WHERE p.id = paragraph_id AND p.deleted_at IS NULL AND c.status = 'published' AND c.deleted_at IS NULL
          AND s.status = 'published' AND s.deleted_at IS NULL));

COMMENT ON TABLE public.story_paragraph_translations IS 'The translation of one text, heading or quote paragraph into the story''s translation language (STY-50). A paragraph without a row is untranslated; that does not block publishing.';
COMMENT ON COLUMN public.story_paragraph_translations.chapter_id IS 'The paragraph''s chapter, copied so the story_content stream selects translations the way it selects paragraphs.';
COMMENT ON COLUMN public.story_paragraph_translations.body IS 'Plain text, no marks.';
COMMENT ON COLUMN public.story_paragraph_translations.deleted_at IS 'The editor cleared the translation or removed the paragraph; propagates to offline devices.';

alter publication powersync add table public.story_paragraph_translations;
