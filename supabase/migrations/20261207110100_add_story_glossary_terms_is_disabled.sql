-- An editor turns off a wrong automatic match (WBS 21.9; docs/product/features/stories.md section 11, AC-ST09). The row stays so the next
-- match of the same word on the same range keeps it off.
-- Rollback plan: recreate the select policy without is_disabled, then alter table public.story_glossary_terms drop column is_disabled.
ALTER TABLE public.story_glossary_terms ADD COLUMN is_disabled boolean DEFAULT false NOT NULL;
ALTER TABLE public.story_glossary_terms ADD CONSTRAINT story_glossary_terms_disabled_source_check CHECK (NOT is_disabled OR source = 'deck'::text);

DROP POLICY story_glossary_terms__select__published ON public.story_glossary_terms;
CREATE POLICY story_glossary_terms__select__published ON public.story_glossary_terms FOR SELECT TO authenticated
    USING (deleted_at IS NULL AND NOT needs_review AND NOT is_disabled AND EXISTS (
        SELECT 1 FROM public.story_paragraphs p JOIN public.story_chapters c ON c.id = p.chapter_id JOIN public.stories s ON s.id = c.story_id
        WHERE p.id = paragraph_id AND p.deleted_at IS NULL AND c.status = 'published' AND c.deleted_at IS NULL
          AND s.status = 'published' AND s.deleted_at IS NULL));

COMMENT ON COLUMN public.story_glossary_terms.is_disabled IS 'A deck match an editor turned off as wrong (AC-ST09): hidden from learners and kept off when the text is matched again.';
COMMENT ON COLUMN public.story_glossary_terms.source IS 'manual: written by an editor; deck: matched on the server from a linked curated deck (STY-56), meaning copied from the card.';
