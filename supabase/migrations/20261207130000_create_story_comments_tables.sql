-- Paragraph comments of stories (WBS 21.12; docs/product/features/stories.md section 4.4, STY-30..STY-40): comments, reports and comment bans.
-- Learners never touch these tables directly: every read and write goes through the fc_stories_* comment routines (security definer), which
-- check the chapter, the ban, the rate limit and what each reader may see (ST11). Not synced (comments need the network, ST8).
-- Rollback plan: drop table public.story_comment_reports, public.story_comment_bans, public.story_comments (nothing else references them).
CREATE TABLE public.story_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    story_id uuid NOT NULL,
    chapter_id uuid NOT NULL,
    paragraph_id uuid,
    parent_id uuid,
    author_id uuid,
    body text NOT NULL,
    status text DEFAULT 'visible'::text NOT NULL,
    report_count integer DEFAULT 0 NOT NULL,
    edited_at timestamp with time zone,
    hidden_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_comments_pkey PRIMARY KEY (id),
    CONSTRAINT story_comments_story_id_fkey FOREIGN KEY (story_id) REFERENCES public.stories (id) ON DELETE CASCADE,
    CONSTRAINT story_comments_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.story_chapters (id) ON DELETE CASCADE,
    CONSTRAINT story_comments_paragraph_id_fkey FOREIGN KEY (paragraph_id) REFERENCES public.story_paragraphs (id) ON DELETE CASCADE,
    CONSTRAINT story_comments_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.story_comments (id) ON DELETE CASCADE,
    CONSTRAINT story_comments_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT story_comments_body_check CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
    CONSTRAINT story_comments_status_check CHECK (status = ANY (ARRAY['visible'::text, 'auto_hidden'::text, 'hidden'::text, 'deleted'::text])),
    CONSTRAINT story_comments_report_count_check CHECK (report_count >= 0),
    CONSTRAINT story_comments_hidden_reason_check CHECK (hidden_reason IS NULL OR char_length(hidden_reason) <= 500)
);

COMMENT ON TABLE public.story_comments IS 'A learner''s comment on a paragraph of a published chapter (paragraph_id null = the whole chapter), one reply level (STY-31, STY-32). Read and written only through fc_stories_* routines.';
COMMENT ON COLUMN public.story_comments.parent_id IS 'The root comment this one answers; always a root (a reply to a reply is stored on the root, STY-32).';
COMMENT ON COLUMN public.story_comments.author_id IS 'The writer; null once the account is deleted ("Người dùng đã xoá", STY-39).';
COMMENT ON COLUMN public.story_comments.status IS 'visible; auto_hidden = report threshold reached (STY-36); hidden = an admin hid it (STY-37); deleted = removed by its writer or an admin (STY-33).';
COMMENT ON COLUMN public.story_comments.report_count IS 'Open reports, kept by fc_stories_report_comment; reaching stories.comment_report_threshold hides the comment.';

CREATE INDEX idx_story_comments__chapter_paragraph_created ON public.story_comments USING btree (chapter_id, paragraph_id, created_at DESC) WHERE parent_id IS NULL;
CREATE INDEX idx_story_comments__parent_id ON public.story_comments USING btree (parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX idx_story_comments__author_created ON public.story_comments USING btree (author_id, created_at DESC);
CREATE INDEX idx_story_comments__story_id ON public.story_comments USING btree (story_id);
CREATE INDEX idx_story_comments__paragraph_id ON public.story_comments USING btree (paragraph_id) WHERE paragraph_id IS NOT NULL;

CREATE TRIGGER trg_story_comments__before_update BEFORE UPDATE ON public.story_comments
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

CREATE TABLE public.story_comment_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    comment_id uuid NOT NULL,
    reporter_id uuid NOT NULL,
    reason text NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    CONSTRAINT story_comment_reports_pkey PRIMARY KEY (id),
    CONSTRAINT story_comment_reports_comment_id_reporter_id_key UNIQUE (comment_id, reporter_id),
    CONSTRAINT story_comment_reports_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES public.story_comments (id) ON DELETE CASCADE,
    CONSTRAINT story_comment_reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT story_comment_reports_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT story_comment_reports_reason_check CHECK (reason = ANY (ARRAY['spam'::text, 'abuse'::text, 'spoiler'::text, 'other'::text])),
    CONSTRAINT story_comment_reports_note_check CHECK (note IS NULL OR char_length(note) <= 500),
    CONSTRAINT story_comment_reports_other_note_check CHECK (reason <> 'other'::text OR char_length(btrim(coalesce(note, ''))) >= 1)
);

COMMENT ON TABLE public.story_comment_reports IS 'One report per learner and comment (STY-35); resolved_at set when an admin keeps, hides or deletes the comment (STY-37).';

CREATE INDEX idx_story_comment_reports__reporter_id ON public.story_comment_reports USING btree (reporter_id);
CREATE INDEX idx_story_comment_reports__open ON public.story_comment_reports USING btree (comment_id) WHERE resolved_at IS NULL;
CREATE INDEX idx_story_comment_reports__resolved_by ON public.story_comment_reports USING btree (resolved_by) WHERE resolved_by IS NOT NULL;

CREATE TABLE public.story_comment_bans (
    user_id uuid NOT NULL,
    until timestamp with time zone,
    reason text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT story_comment_bans_pkey PRIMARY KEY (user_id),
    CONSTRAINT story_comment_bans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE,
    CONSTRAINT story_comment_bans_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users (id) ON DELETE SET NULL,
    CONSTRAINT story_comment_bans_reason_check CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500)
);

CREATE INDEX idx_story_comment_bans__created_by ON public.story_comment_bans USING btree (created_by) WHERE created_by IS NOT NULL;

COMMENT ON TABLE public.story_comment_bans IS 'An account that may not comment on stories (STY-37); until null = for good, a past until = no longer banned.';

CREATE TRIGGER trg_story_comment_bans__before_update BEFORE UPDATE ON public.story_comment_bans
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

ALTER TABLE public.story_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_comment_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_comment_bans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.story_comments, public.story_comment_reports, public.story_comment_bans FROM PUBLIC, anon, authenticated;
