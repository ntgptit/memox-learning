-- Counts of a story shown in the catalogue (WBS 21.11; stories.md STY-20, STY-21): likes of its chapters and learners who started it.
-- Kept by triggers on story_chapter_likes and user_story_progress; synced with the catalogue (late is fine, STY-21). Learners never write it.
-- Rollback plan: alter publication powersync drop table public.story_stats (after the sync config stops selecting it), then
-- drop table public.story_stats.
CREATE TABLE public.story_stats (
    story_id uuid NOT NULL,
    like_count integer DEFAULT 0 NOT NULL,
    reader_count integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_stats_pkey PRIMARY KEY (story_id),
    CONSTRAINT story_stats_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT story_stats_like_count_check CHECK (like_count >= 0),
    CONSTRAINT story_stats_reader_count_check CHECK (reader_count >= 0)
);

COMMENT ON TABLE public.story_stats IS 'Server counts of a story (STY-21), written only by triggers.';
COMMENT ON COLUMN public.story_stats.like_count IS 'Likes not withdrawn of the story''s chapters, deleted chapters included.';
COMMENT ON COLUMN public.story_stats.reader_count IS 'Learners with a reading position in the story (user_story_progress rows).';

ALTER TABLE public.story_stats ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.story_stats TO authenticated;
CREATE POLICY story_stats__select__published ON public.story_stats FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.stories s WHERE s.id = story_id AND s.status = 'published' AND s.deleted_at IS NULL));

alter publication powersync add table public.story_stats;
