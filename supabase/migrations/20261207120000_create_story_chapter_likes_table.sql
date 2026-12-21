-- A learner's like of a chapter (WBS 21.11; docs/product/features/stories.md STY-20, AC-ST05): one row per learner and chapter, liked again
-- by clearing deleted_at, so an unlike reaches the learner's other devices. Written on the device and uploaded (stream user_stories).
-- Rollback plan: alter publication powersync drop table public.story_chapter_likes (after the sync config stops selecting it), then
-- drop table public.story_chapter_likes.
CREATE TABLE public.story_chapter_likes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    story_id uuid NOT NULL,
    chapter_id uuid NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_chapter_likes_pkey PRIMARY KEY (id),
    CONSTRAINT story_chapter_likes_user_id_chapter_id_key UNIQUE (user_id, chapter_id),
    CONSTRAINT story_chapter_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT story_chapter_likes_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT story_chapter_likes_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.story_chapters (id) ON DELETE CASCADE
);

COMMENT ON TABLE public.story_chapter_likes IS 'A learner''s like of a published chapter (STY-20); deleted_at set = unliked. story_id is the chapter''s story, set by the server.';

CREATE INDEX idx_story_chapter_likes__chapter_id ON public.story_chapter_likes USING btree (chapter_id);
CREATE INDEX idx_story_chapter_likes__story_id ON public.story_chapter_likes USING btree (story_id);

CREATE TRIGGER trg_story_chapter_likes__before_update BEFORE UPDATE ON public.story_chapter_likes
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

ALTER TABLE public.story_chapter_likes ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON TABLE public.story_chapter_likes TO authenticated;

-- A like is created only on a chapter the learner can read (published, in a published story); the chapter policy decides that.
CREATE POLICY story_chapter_likes__select__owner ON public.story_chapter_likes FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));
CREATE POLICY story_chapter_likes__insert__owner ON public.story_chapter_likes FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.story_chapters c WHERE c.id = chapter_id));
CREATE POLICY story_chapter_likes__update__owner ON public.story_chapter_likes FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

alter publication powersync add table public.story_chapter_likes;
