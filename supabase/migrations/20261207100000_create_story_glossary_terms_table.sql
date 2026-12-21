-- Marked words of a story's paragraphs (WBS 21.8; docs/product/features/stories.md STY-60, STY-61, STY-65, section 8). This WP writes the
-- manual ones; source 'deck' rows (STY-56) come with WBS 21.9.
-- Rollback plan: alter publication powersync drop table public.story_glossary_terms (after the sync config stops selecting it),
-- then drop table public.story_glossary_terms (nothing references it).
CREATE TABLE public.story_glossary_terms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    paragraph_id uuid NOT NULL,
    chapter_id uuid NOT NULL,
    start_offset integer NOT NULL,
    char_count integer NOT NULL,
    source text DEFAULT 'manual'::text NOT NULL,
    card_id uuid,
    meaning text,
    transcription text,
    part_of_speech_id smallint,
    lemma text,
    note text,
    needs_review boolean DEFAULT false NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_glossary_terms_pkey PRIMARY KEY (id),
    CONSTRAINT story_glossary_terms_paragraph_id_fkey FOREIGN KEY (paragraph_id) REFERENCES public.story_paragraphs (id) ON DELETE CASCADE,
    CONSTRAINT story_glossary_terms_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.story_chapters (id) ON DELETE CASCADE,
    CONSTRAINT story_glossary_terms_card_id_fkey FOREIGN KEY (card_id) REFERENCES public.curated_cards (id) ON DELETE CASCADE,
    CONSTRAINT story_glossary_terms_part_of_speech_id_fkey FOREIGN KEY (part_of_speech_id) REFERENCES public.parts_of_speech (id),
    CONSTRAINT story_glossary_terms_range_check CHECK (start_offset >= 0 AND char_count >= 1),
    CONSTRAINT story_glossary_terms_source_check CHECK (source = ANY (ARRAY['manual'::text, 'deck'::text])),
    CONSTRAINT story_glossary_terms_source_content_check CHECK (
        (source = 'manual'::text AND card_id IS NULL AND meaning IS NOT NULL AND char_length(btrim(meaning)) BETWEEN 1 AND 500)
        OR (source = 'deck'::text AND card_id IS NOT NULL)),
    CONSTRAINT story_glossary_terms_texts_check CHECK (char_length(coalesce(transcription, '')) <= 200 AND char_length(coalesce(lemma, '')) <= 200
        AND char_length(coalesce(note, '')) <= 500)
);

CREATE INDEX idx_story_glossary_terms__chapter_id ON public.story_glossary_terms USING btree (chapter_id);
CREATE INDEX idx_story_glossary_terms__paragraph_id ON public.story_glossary_terms USING btree (paragraph_id);
CREATE INDEX idx_story_glossary_terms__card_id ON public.story_glossary_terms USING btree (card_id) WHERE card_id IS NOT NULL;
CREATE INDEX idx_story_glossary_terms__part_of_speech_id ON public.story_glossary_terms USING btree (part_of_speech_id) WHERE part_of_speech_id IS NOT NULL;

CREATE TRIGGER trg_story_glossary_terms__before_update BEFORE UPDATE ON public.story_glossary_terms
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

-- Written only by fc_stories_save_chapter_content (and, from WBS 21.9, the deck matching); learners read the live, reviewed terms of
-- published chapters (STY-61: a term waiting for review is not shown).
ALTER TABLE public.story_glossary_terms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.story_glossary_terms FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.story_glossary_terms TO authenticated;
CREATE POLICY story_glossary_terms__select__published ON public.story_glossary_terms FOR SELECT TO authenticated
    USING (deleted_at IS NULL AND NOT needs_review AND EXISTS (
        SELECT 1 FROM public.story_paragraphs p JOIN public.story_chapters c ON c.id = p.chapter_id JOIN public.stories s ON s.id = c.story_id
        WHERE p.id = paragraph_id AND p.deleted_at IS NULL AND c.status = 'published' AND c.deleted_at IS NULL
          AND s.status = 'published' AND s.deleted_at IS NULL));

COMMENT ON TABLE public.story_glossary_terms IS 'A marked word of a text paragraph: a range of its text with a meaning (STY-60, STY-65). Manual terms win over deck terms on the same range.';
COMMENT ON COLUMN public.story_glossary_terms.chapter_id IS 'The paragraph''s chapter, copied so the story_content stream selects terms the way it selects paragraphs.';
COMMENT ON COLUMN public.story_glossary_terms.start_offset IS 'First character of the range in the paragraph''s text, counted as the marks of story_paragraphs.body are.';
COMMENT ON COLUMN public.story_glossary_terms.char_count IS 'Characters of the range (at least 1).';
COMMENT ON COLUMN public.story_glossary_terms.source IS 'manual: written by an editor; deck: matched from a linked curated deck (card_id gives the meaning, WBS 21.9).';
COMMENT ON COLUMN public.story_glossary_terms.note IS 'Editor''s note; not synced to learners.';
COMMENT ON COLUMN public.story_glossary_terms.needs_review IS 'An edit of the paragraph touched the range (STY-61): hidden from learners until an editor confirms it.';

alter publication powersync add table public.story_glossary_terms;
