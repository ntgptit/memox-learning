-- Story reading tables (docs/product/features/stories.md section 8, WBS 21.1): stories, chapters, paragraphs written by content editors; library and reading position per learner.
-- Rollback plan: drop table public.user_story_progress, public.user_story_library, public.story_paragraphs, public.story_chapters, public.story_tags, public.stories (nothing else references them).

CREATE TABLE public.stories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    cover_asset_id uuid,
    text_language_id smallint NOT NULL,
    translation_language_id smallint,
    level_tag_id uuid,
    is_learnable boolean DEFAULT false NOT NULL,
    is_completed boolean DEFAULT false NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    first_published_at timestamp with time zone,
    deleted_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stories_pkey PRIMARY KEY (id),
    CONSTRAINT stories_cover_asset_id_fkey FOREIGN KEY (cover_asset_id) REFERENCES public.media_assets (id) ON DELETE SET NULL,
    CONSTRAINT stories_text_language_id_fkey FOREIGN KEY (text_language_id) REFERENCES public.languages (id),
    CONSTRAINT stories_translation_language_id_fkey FOREIGN KEY (translation_language_id) REFERENCES public.languages (id),
    CONSTRAINT stories_level_tag_id_fkey FOREIGN KEY (level_tag_id) REFERENCES public.content_tags (id) ON DELETE SET NULL,
    CONSTRAINT stories_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT stories_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT stories_description_check CHECK (char_length(description) <= 4000),
    CONSTRAINT stories_status_check CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'hidden'::text])),
    CONSTRAINT stories_published_once_check CHECK (status <> 'published'::text OR first_published_at IS NOT NULL),
    CONSTRAINT stories_translation_language_check CHECK (translation_language_id IS NULL OR translation_language_id <> text_language_id),
    CONSTRAINT stories_learnable_translation_check CHECK (NOT is_learnable OR translation_language_id IS NOT NULL)
);

CREATE TABLE public.story_tags (
    story_id uuid NOT NULL,
    tag_id uuid NOT NULL,
    CONSTRAINT story_tags_pkey PRIMARY KEY (story_id, tag_id),
    CONSTRAINT story_tags_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT story_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES public.content_tags (id) ON DELETE CASCADE
);

CREATE TABLE public.story_chapters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    story_id uuid NOT NULL,
    "position" integer NOT NULL,
    title text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    first_published_at timestamp with time zone,
    word_count integer DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_chapters_pkey PRIMARY KEY (id),
    CONSTRAINT story_chapters_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT story_chapters_position_check CHECK ("position" >= 1),
    CONSTRAINT story_chapters_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT story_chapters_status_check CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'hidden'::text])),
    CONSTRAINT story_chapters_published_once_check CHECK (status <> 'published'::text OR first_published_at IS NOT NULL),
    CONSTRAINT story_chapters_word_count_check CHECK (word_count >= 0)
);

CREATE TABLE public.story_paragraphs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid NOT NULL,
    "position" integer NOT NULL,
    kind text NOT NULL,
    body jsonb,
    asset_id uuid,
    caption text,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_paragraphs_pkey PRIMARY KEY (id),
    CONSTRAINT story_paragraphs_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.story_chapters (id) ON DELETE CASCADE,
    CONSTRAINT story_paragraphs_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.media_assets (id) ON DELETE RESTRICT,
    CONSTRAINT story_paragraphs_position_check CHECK ("position" >= 1),
    CONSTRAINT story_paragraphs_kind_check CHECK (kind = ANY (ARRAY['text'::text, 'heading'::text, 'quote'::text, 'image'::text, 'divider'::text])),
    CONSTRAINT story_paragraphs_kind_content_check CHECK (
        (kind = ANY (ARRAY['text'::text, 'heading'::text, 'quote'::text]) AND jsonb_typeof(body) = 'object' AND asset_id IS NULL AND caption IS NULL)
        OR (kind = 'image'::text AND body IS NULL AND asset_id IS NOT NULL)
        OR (kind = 'divider'::text AND body IS NULL AND asset_id IS NULL AND caption IS NULL)),
    CONSTRAINT story_paragraphs_caption_check CHECK (caption IS NULL OR char_length(caption) <= 300)
);

CREATE TABLE public.user_story_library (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    story_id uuid NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_story_library_pkey PRIMARY KEY (id),
    CONSTRAINT user_story_library_user_id_story_id_key UNIQUE (user_id, story_id),
    CONSTRAINT user_story_library_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT user_story_library_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE
);

CREATE TABLE public.user_story_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    story_id uuid NOT NULL,
    chapter_id uuid,
    paragraph_id uuid,
    ratio double precision DEFAULT 0 NOT NULL,
    read_chapter_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_story_progress_pkey PRIMARY KEY (id),
    CONSTRAINT user_story_progress_user_id_story_id_key UNIQUE (user_id, story_id),
    CONSTRAINT user_story_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT user_story_progress_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT user_story_progress_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.story_chapters (id) ON DELETE SET NULL,
    CONSTRAINT user_story_progress_paragraph_id_fkey FOREIGN KEY (paragraph_id) REFERENCES public.story_paragraphs (id) ON DELETE SET NULL,
    CONSTRAINT user_story_progress_ratio_check CHECK (ratio >= 0 AND ratio <= 1),
    CONSTRAINT user_story_progress_read_chapter_ids_check CHECK (jsonb_typeof(read_chapter_ids) = 'array')
);

CREATE INDEX idx_stories__status_first_published ON public.stories USING btree (status, first_published_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_stories__cover_asset_id ON public.stories USING btree (cover_asset_id) WHERE cover_asset_id IS NOT NULL;
CREATE INDEX idx_stories__text_language_id ON public.stories USING btree (text_language_id);
CREATE INDEX idx_stories__translation_language_id ON public.stories USING btree (translation_language_id) WHERE translation_language_id IS NOT NULL;
CREATE INDEX idx_stories__level_tag_id ON public.stories USING btree (level_tag_id) WHERE level_tag_id IS NOT NULL;
CREATE INDEX idx_stories__created_by ON public.stories USING btree (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX idx_story_tags__tag_id ON public.story_tags USING btree (tag_id);
CREATE INDEX idx_story_chapters__story_id_position ON public.story_chapters USING btree (story_id, "position");
CREATE INDEX idx_story_paragraphs__chapter_id_position ON public.story_paragraphs USING btree (chapter_id, "position");
CREATE INDEX idx_story_paragraphs__asset_id ON public.story_paragraphs USING btree (asset_id) WHERE asset_id IS NOT NULL;
CREATE INDEX idx_user_story_library__story_id ON public.user_story_library USING btree (story_id);
CREATE INDEX idx_user_story_progress__story_id ON public.user_story_progress USING btree (story_id);
CREATE INDEX idx_user_story_progress__chapter_id ON public.user_story_progress USING btree (chapter_id) WHERE chapter_id IS NOT NULL;
CREATE INDEX idx_user_story_progress__paragraph_id ON public.user_story_progress USING btree (paragraph_id) WHERE paragraph_id IS NOT NULL;

CREATE TRIGGER trg_stories__before_update BEFORE UPDATE ON public.stories
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_story_chapters__before_update BEFORE UPDATE ON public.story_chapters
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_story_paragraphs__before_update BEFORE UPDATE ON public.story_paragraphs
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_user_story_library__before_update BEFORE UPDATE ON public.user_story_library
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_user_story_progress__before_update BEFORE UPDATE ON public.user_story_progress
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_paragraphs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_story_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_story_progress ENABLE ROW LEVEL SECURITY;

-- Story content is written only by the fc_stories_* routines (security definer, content editors, ST1); learners read what is published (STY-03).
REVOKE ALL ON TABLE public.stories, public.story_tags, public.story_chapters, public.story_paragraphs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.stories, public.story_tags, public.story_chapters, public.story_paragraphs TO authenticated;

CREATE POLICY stories__select__published ON public.stories FOR SELECT TO authenticated
    USING (status = 'published' AND deleted_at IS NULL);
CREATE POLICY story_tags__select__published ON public.story_tags FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.stories s WHERE s.id = story_id AND s.status = 'published' AND s.deleted_at IS NULL));
CREATE POLICY story_chapters__select__published ON public.story_chapters FOR SELECT TO authenticated
    USING (status = 'published' AND deleted_at IS NULL
        AND EXISTS (SELECT 1 FROM public.stories s WHERE s.id = story_id AND s.status = 'published' AND s.deleted_at IS NULL));
CREATE POLICY story_paragraphs__select__published ON public.story_paragraphs FOR SELECT TO authenticated
    USING (deleted_at IS NULL AND EXISTS (
        SELECT 1 FROM public.story_chapters c JOIN public.stories s ON s.id = c.story_id
        WHERE c.id = chapter_id AND c.status = 'published' AND c.deleted_at IS NULL AND s.status = 'published' AND s.deleted_at IS NULL));

-- The learner's own library and reading position: written on the device and uploaded (ST11). No hard delete: deleted_at propagates offline.
REVOKE ALL ON TABLE public.user_story_library, public.user_story_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_story_library, public.user_story_progress TO authenticated;

CREATE POLICY user_story_library__select__owner ON public.user_story_library FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_story_library__insert__owner ON public.user_story_library FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY user_story_library__update__owner ON public.user_story_library FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY user_story_progress__select__owner ON public.user_story_progress FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_story_progress__insert__owner ON public.user_story_progress FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY user_story_progress__update__owner ON public.user_story_progress FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

COMMENT ON TABLE public.stories IS 'A story written by content editors (stories.md ST1). Learners see it only while status = published and deleted_at is null.';
COMMENT ON COLUMN public.stories.cover_asset_id IS 'System image (media_assets with no owner); must be published before the story is (STY-01).';
COMMENT ON COLUMN public.stories.text_language_id IS 'Language the story is written in.';
COMMENT ON COLUMN public.stories.translation_language_id IS 'Language of the paragraph translations and glossary meanings; required when is_learnable (STY-05).';
COMMENT ON COLUMN public.stories.level_tag_id IS 'content_tags row of kind level (e.g. a TOPIK level).';
COMMENT ON COLUMN public.stories.is_learnable IS 'Turns on the learning tools for learners: translations, glossary, add to deck (ST3).';
COMMENT ON COLUMN public.stories.is_completed IS 'The editor has released every chapter; learners stop waiting for new ones (STY-13).';
COMMENT ON COLUMN public.stories.status IS 'draft (never shown) | published | hidden (taken off the catalogue; library rows are kept, STY-03).';
COMMENT ON COLUMN public.stories.first_published_at IS 'Set the first time the story is published and never cleared; a published story cannot go back to draft.';
COMMENT ON COLUMN public.stories.deleted_at IS 'Soft delete of a story that was once published (STY-08); a never-published story is deleted for real.';
COMMENT ON TABLE public.story_tags IS 'Genre and topic tags of a story (content_tags).';
COMMENT ON TABLE public.story_chapters IS 'Chapter of a story, published one by one (ST5). Learners see published chapters of a published story.';
COMMENT ON COLUMN public.story_chapters.position IS '1-based order among the chapters that are not deleted; kept contiguous by fc_stories_* routines.';
COMMENT ON COLUMN public.story_chapters.first_published_at IS 'Set on the first publish and kept on later hide/publish, so a republish sends no new notification (STY-02).';
COMMENT ON COLUMN public.story_chapters.word_count IS 'Words of the text paragraphs, counted by fc_stories_save_chapter_content.';
COMMENT ON TABLE public.story_paragraphs IS 'One block of a chapter (ST9). The id is stable across edits so comments, translations, glossary terms and reading positions stay anchored.';
COMMENT ON COLUMN public.story_paragraphs.body IS 'text | heading | quote: {"text": string, "marks": [{"type": "bold"|"italic", "start": int, "length": int}]} (start and length in characters); null for image and divider.';
COMMENT ON COLUMN public.story_paragraphs.asset_id IS 'System image shown by an image block.';
COMMENT ON COLUMN public.story_paragraphs.deleted_at IS 'The editor removed the block; kept so comments and positions anchored to it are not lost (ST10).';
COMMENT ON TABLE public.user_story_library IS 'Stories a learner added to their library; decides which story content is downloaded for offline reading (ST8).';
COMMENT ON COLUMN public.user_story_library.deleted_at IS 'The learner removed the story; re-adding clears it on the same row.';
COMMENT ON TABLE public.user_story_progress IS 'Last reading position of a learner in a story (STY-12, STY-13); the newest updated_at wins.';
COMMENT ON COLUMN public.user_story_progress.paragraph_id IS 'First paragraph visible on screen when the learner stopped scrolling.';
COMMENT ON COLUMN public.user_story_progress.ratio IS 'Share of the current chapter read, 0..1.';
COMMENT ON COLUMN public.user_story_progress.read_chapter_ids IS 'JSON array of chapter ids the learner read to the end (STY-13).';
