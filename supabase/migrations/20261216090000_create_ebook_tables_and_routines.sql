-- WBS-EBK-PRD-01: Ebooks catalogue, server-only chapter drafts, immutable revisions, sheet profiles,
-- plug-and-play audio track bindings, learner offline-first tables, EB12 media protection, and fc_ebooks_* RPCs.
-- Rollback plan: alter publication powersync drop table public.ebook_series, public.ebooks,
--   public.ebook_translation_languages, public.ebook_deck_links, public.ebook_chapters,
--   public.ebook_chapter_revisions, public.ebook_chapter_translation_revisions,
--   public.ebook_sheet_profiles, public.ebook_audio_tracks, public.user_ebook_library,
--   public.user_ebook_book_progress, public.user_ebook_chapter_progress, public.user_ebook_answers;
--   drop trigger media_assets_ebook_guard on public.media_assets;
--   drop function private.fc_media_guard_media_assets_ebook_trigger();
--   drop all fc_ebooks_* functions/triggers and drop the 14 ebook tables in reverse dependency order.

-- ============================================================================
-- 1. Tables — Group A (Catalogue, Drafts, Immutable Revisions, Audio Tracks)
-- ============================================================================

CREATE TABLE public.ebook_series (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    language_id smallint NOT NULL REFERENCES public.languages(id),
    cover_media_id uuid REFERENCES public.media_assets(id),
    status text DEFAULT 'draft'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT ebook_series_slug_check CHECK (char_length(btrim(slug)) BETWEEN 1 AND 120),
    CONSTRAINT ebook_series_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT ebook_series_status_check CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text]))
);

CREATE TABLE public.ebooks (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    series_id uuid NOT NULL REFERENCES public.ebook_series(id),
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    level text DEFAULT ''::text NOT NULL,
    template_key text NOT NULL,
    fidelity_tier text DEFAULT 'crafted'::text NOT NULL,
    source_language_id smallint NOT NULL REFERENCES public.languages(id),
    cover_media_id uuid REFERENCES public.media_assets(id),
    access_mode text DEFAULT 'public_authenticated'::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    is_visible boolean DEFAULT false NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT ebooks_slug_check CHECK (char_length(btrim(slug)) BETWEEN 1 AND 120),
    CONSTRAINT ebooks_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT ebooks_template_key_check CHECK (char_length(btrim(template_key)) BETWEEN 1 AND 120),
    CONSTRAINT ebooks_fidelity_tier_check CHECK (fidelity_tier = ANY (ARRAY['crafted'::text, 'reading'::text, 'sheet'::text])),
    CONSTRAINT ebooks_access_mode_check CHECK (access_mode = ANY (ARRAY['public_authenticated'::text, 'class_assigned'::text, 'paid'::text])),
    CONSTRAINT ebooks_status_check CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text]))
);

CREATE TABLE public.ebook_translation_languages (
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    language_id smallint NOT NULL REFERENCES public.languages(id),
    status text DEFAULT 'draft'::text NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    is_visible boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ebook_translation_languages_pkey PRIMARY KEY (ebook_id, language_id),
    CONSTRAINT ebook_translation_languages_status_check CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])),
    CONSTRAINT ebook_translation_languages_position_check CHECK ("position" >= 0)
);

CREATE TABLE public.ebook_deck_links (
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    translation_language_id smallint NOT NULL REFERENCES public.languages(id),
    curated_deck_id uuid NOT NULL REFERENCES public.curated_decks(id) ON DELETE CASCADE,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ebook_deck_links_pkey PRIMARY KEY (ebook_id, translation_language_id, curated_deck_id)
);

CREATE TABLE public.ebook_chapters (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    chapter_number integer NOT NULL,
    title text NOT NULL,
    page_label_range text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    published_revision_id uuid,
    is_visible boolean DEFAULT false NOT NULL,
    estimated_size_bytes integer DEFAULT 0 NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT ebook_chapters_ebook_id_chapter_number_key UNIQUE (ebook_id, chapter_number),
    CONSTRAINT ebook_chapters_chapter_number_check CHECK (chapter_number >= 0),
    CONSTRAINT ebook_chapters_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT ebook_chapters_status_check CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])),
    CONSTRAINT ebook_chapters_estimated_size_bytes_check CHECK (estimated_size_bytes >= 0)
);

CREATE TABLE public.ebook_chapter_drafts (
    chapter_id uuid NOT NULL PRIMARY KEY REFERENCES public.ebook_chapters(id) ON DELETE CASCADE,
    schema_version integer DEFAULT 1 NOT NULL,
    min_template_version text DEFAULT '1.0.0'::text NOT NULL,
    document_json jsonb NOT NULL,
    draft_translations_json jsonb DEFAULT '{}'::jsonb NOT NULL,
    media_asset_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    candidate_hash text NOT NULL,
    updated_by uuid REFERENCES auth.users(id),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ebook_chapter_drafts_schema_version_check CHECK (schema_version >= 1),
    CONSTRAINT ebook_chapter_drafts_candidate_hash_check CHECK (char_length(btrim(candidate_hash)) >= 1)
);

CREATE TABLE public.ebook_chapter_revisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    chapter_id uuid NOT NULL REFERENCES public.ebook_chapters(id) ON DELETE CASCADE,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    revision_number integer NOT NULL,
    template_key text NOT NULL,
    schema_version integer DEFAULT 1 NOT NULL,
    min_template_version text DEFAULT '1.0.0'::text NOT NULL,
    document_json jsonb NOT NULL,
    media_asset_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    content_hash text NOT NULL,
    idempotency_key text UNIQUE,
    published_by uuid REFERENCES auth.users(id),
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ebook_chapter_revisions_chapter_id_revision_number_key UNIQUE (chapter_id, revision_number),
    CONSTRAINT ebook_chapter_revisions_revision_number_check CHECK (revision_number >= 1),
    CONSTRAINT ebook_chapter_revisions_schema_version_check CHECK (schema_version >= 1)
);

ALTER TABLE public.ebook_chapters
    ADD CONSTRAINT ebook_chapters_published_revision_id_fkey
    FOREIGN KEY (published_revision_id) REFERENCES public.ebook_chapter_revisions(id);

CREATE TABLE public.ebook_chapter_translation_revisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    revision_id uuid NOT NULL REFERENCES public.ebook_chapter_revisions(id) ON DELETE CASCADE,
    chapter_id uuid NOT NULL REFERENCES public.ebook_chapters(id) ON DELETE CASCADE,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    language_id smallint NOT NULL REFERENCES public.languages(id),
    translations_json jsonb NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ebook_chapter_translation_revisions_revision_id_language_id_key UNIQUE (revision_id, language_id)
);

CREATE TABLE public.ebook_sheet_profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    revision_id uuid NOT NULL REFERENCES public.ebook_chapter_revisions(id) ON DELETE CASCADE,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    page_id text NOT NULL,
    renderer_version text NOT NULL,
    profile_json jsonb NOT NULL,
    checksum text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ebook_sheet_profiles_revision_page_renderer_key UNIQUE (revision_id, page_id, renderer_version)
);

CREATE TABLE public.ebook_audio_tracks (
    id text NOT NULL PRIMARY KEY,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    chapter_id uuid REFERENCES public.ebook_chapters(id) ON DELETE SET NULL,
    track_key text NOT NULL,
    label text DEFAULT ''::text NOT NULL,
    media_asset_id uuid REFERENCES public.media_assets(id),
    duration_ms integer,
    status text DEFAULT 'pending'::text NOT NULL,
    updated_by uuid REFERENCES auth.users(id),
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ebook_audio_tracks_ebook_id_track_key_key UNIQUE (ebook_id, track_key),
    CONSTRAINT ebook_audio_tracks_track_key_check CHECK (char_length(btrim(track_key)) BETWEEN 1 AND 120),
    CONSTRAINT ebook_audio_tracks_duration_ms_check CHECK (duration_ms IS NULL OR duration_ms > 0),
    CONSTRAINT ebook_audio_tracks_status_check CHECK (status = ANY (ARRAY['pending'::text, 'published'::text])),
    CONSTRAINT ebook_audio_tracks_status_media_check CHECK (
        (status = 'pending'::text AND media_asset_id IS NULL)
        OR (status = 'published'::text AND media_asset_id IS NOT NULL)
    )
);

-- ============================================================================
-- 2. Tables — Group B (Learner Offline-First Data)
-- ============================================================================

CREATE TABLE public.user_ebook_library (
    id text NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_ebook_library_user_id_ebook_id_key UNIQUE (user_id, ebook_id)
);

CREATE TABLE public.user_ebook_book_progress (
    id text NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    chapter_id uuid REFERENCES public.ebook_chapters(id) ON DELETE SET NULL,
    page_id text,
    block_id text,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_ebook_book_progress_user_id_ebook_id_key UNIQUE (user_id, ebook_id)
);

CREATE TABLE public.user_ebook_chapter_progress (
    id text NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    chapter_id uuid NOT NULL REFERENCES public.ebook_chapters(id) ON DELETE CASCADE,
    revision_id uuid REFERENCES public.ebook_chapter_revisions(id) ON DELETE SET NULL,
    page_id text,
    block_id text,
    char_offset integer DEFAULT 0 NOT NULL,
    block_position integer DEFAULT 0 NOT NULL,
    completion_pct smallint DEFAULT 0 NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_ebook_chapter_progress_user_id_chapter_id_key UNIQUE (user_id, chapter_id),
    CONSTRAINT user_ebook_chapter_progress_char_offset_check CHECK (char_offset >= 0),
    CONSTRAINT user_ebook_chapter_progress_block_position_check CHECK (block_position >= 0),
    CONSTRAINT user_ebook_chapter_progress_completion_pct_check CHECK (completion_pct BETWEEN 0 AND 100)
);

CREATE TABLE public.user_ebook_answers (
    id text NOT NULL PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ebook_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
    chapter_id uuid NOT NULL REFERENCES public.ebook_chapters(id) ON DELETE CASCADE,
    revision_id uuid NOT NULL REFERENCES public.ebook_chapter_revisions(id) ON DELETE CASCADE,
    exercise_version integer NOT NULL,
    block_id text NOT NULL,
    item_id text NOT NULL,
    answer_json jsonb NOT NULL,
    is_checked boolean DEFAULT false NOT NULL,
    is_correct boolean,
    client_event_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_ebook_answers_scope_key UNIQUE (user_id, chapter_id, block_id, item_id, exercise_version),
    CONSTRAINT user_ebook_answers_exercise_version_check CHECK (exercise_version >= 1),
    CONSTRAINT user_ebook_answers_no_colon_check CHECK (position(':' in block_id) = 0 AND position(':' in item_id) = 0)
);

-- ============================================================================
-- 3. Foreign-Key, Visibility, and Media-Lookup Indexes
-- ============================================================================

CREATE INDEX idx_ebook_series__language_id ON public.ebook_series USING btree (language_id);
CREATE INDEX idx_ebook_series__cover_media_id ON public.ebook_series USING btree (cover_media_id) WHERE cover_media_id IS NOT NULL;

CREATE INDEX idx_ebooks__series_id ON public.ebooks USING btree (series_id);
CREATE INDEX idx_ebooks__source_language_id ON public.ebooks USING btree (source_language_id);
CREATE INDEX idx_ebooks__cover_media_id ON public.ebooks USING btree (cover_media_id) WHERE cover_media_id IS NOT NULL;
CREATE INDEX idx_ebooks__visible_access ON public.ebooks USING btree (is_visible, access_mode) WHERE is_visible;

CREATE INDEX idx_ebook_translation_languages__language_id ON public.ebook_translation_languages USING btree (language_id);

CREATE INDEX idx_ebook_deck_links__translation_language_id ON public.ebook_deck_links USING btree (translation_language_id);
CREATE INDEX idx_ebook_deck_links__curated_deck_id ON public.ebook_deck_links USING btree (curated_deck_id);

CREATE INDEX idx_ebook_chapters__published_revision_id ON public.ebook_chapters USING btree (published_revision_id) WHERE published_revision_id IS NOT NULL;
CREATE INDEX idx_ebook_chapters__ebook_id_visible ON public.ebook_chapters USING btree (ebook_id) WHERE is_visible;

CREATE INDEX idx_ebook_chapter_drafts__updated_by ON public.ebook_chapter_drafts USING btree (updated_by) WHERE updated_by IS NOT NULL;

CREATE INDEX idx_ebook_chapter_revisions__ebook_id ON public.ebook_chapter_revisions USING btree (ebook_id);
CREATE INDEX idx_ebook_chapter_revisions__published_by ON public.ebook_chapter_revisions USING btree (published_by) WHERE published_by IS NOT NULL;
CREATE INDEX idx_ebook_chapter_revisions__media_asset_ids ON public.ebook_chapter_revisions USING gin (media_asset_ids);

CREATE INDEX idx_ebook_chapter_translation_revisions__chapter_id ON public.ebook_chapter_translation_revisions USING btree (chapter_id);
CREATE INDEX idx_ebook_chapter_translation_revisions__ebook_id ON public.ebook_chapter_translation_revisions USING btree (ebook_id);
CREATE INDEX idx_ebook_chapter_translation_revisions__language_id ON public.ebook_chapter_translation_revisions USING btree (language_id);

CREATE INDEX idx_ebook_sheet_profiles__ebook_id ON public.ebook_sheet_profiles USING btree (ebook_id);

CREATE INDEX idx_ebook_audio_tracks__chapter_id ON public.ebook_audio_tracks USING btree (chapter_id) WHERE chapter_id IS NOT NULL;
CREATE INDEX idx_ebook_audio_tracks__media_asset_id ON public.ebook_audio_tracks USING btree (media_asset_id) WHERE media_asset_id IS NOT NULL;
CREATE INDEX idx_ebook_audio_tracks__updated_by ON public.ebook_audio_tracks USING btree (updated_by) WHERE updated_by IS NOT NULL;

CREATE INDEX idx_user_ebook_library__ebook_id ON public.user_ebook_library USING btree (ebook_id);

CREATE INDEX idx_user_ebook_book_progress__ebook_id ON public.user_ebook_book_progress USING btree (ebook_id);
CREATE INDEX idx_user_ebook_book_progress__chapter_id ON public.user_ebook_book_progress USING btree (chapter_id) WHERE chapter_id IS NOT NULL;

CREATE INDEX idx_user_ebook_chapter_progress__ebook_id ON public.user_ebook_chapter_progress USING btree (ebook_id);
CREATE INDEX idx_user_ebook_chapter_progress__chapter_id ON public.user_ebook_chapter_progress USING btree (chapter_id);
CREATE INDEX idx_user_ebook_chapter_progress__revision_id ON public.user_ebook_chapter_progress USING btree (revision_id) WHERE revision_id IS NOT NULL;

CREATE INDEX idx_user_ebook_answers__ebook_id ON public.user_ebook_answers USING btree (ebook_id);
CREATE INDEX idx_user_ebook_answers__chapter_id ON public.user_ebook_answers USING btree (chapter_id);
CREATE INDEX idx_user_ebook_answers__revision_id ON public.user_ebook_answers USING btree (revision_id);

-- ============================================================================
-- 4. Row-Level Security & Table Privileges
-- ============================================================================

ALTER TABLE public.ebook_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_translation_languages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_deck_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_chapter_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_chapter_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_chapter_translation_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_sheet_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_audio_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ebook_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ebook_book_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ebook_chapter_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ebook_answers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
    public.ebook_series,
    public.ebooks,
    public.ebook_translation_languages,
    public.ebook_deck_links,
    public.ebook_chapters,
    public.ebook_chapter_drafts,
    public.ebook_chapter_revisions,
    public.ebook_chapter_translation_revisions,
    public.ebook_sheet_profiles,
    public.ebook_audio_tracks,
    public.user_ebook_library,
    public.user_ebook_book_progress,
    public.user_ebook_chapter_progress,
    public.user_ebook_answers
FROM PUBLIC, anon, authenticated;

-- Server-only drafts: editors/admins only via RLS; learners see 0 rows and get 42501 on writes.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ebook_chapter_drafts TO authenticated;

CREATE POLICY ebook_chapter_drafts__all__editor ON public.ebook_chapter_drafts
    FOR ALL TO authenticated
    USING ((SELECT public.fc_accounts_check_permission('stories.edit')))
    WITH CHECK ((SELECT public.fc_accounts_check_permission('stories.edit')));

-- Catalogue & content tables: read-only for authenticated; mutations go through fc_ebooks_* RPCs.
GRANT SELECT ON TABLE
    public.ebook_series,
    public.ebooks,
    public.ebook_translation_languages,
    public.ebook_deck_links,
    public.ebook_chapters,
    public.ebook_chapter_revisions,
    public.ebook_chapter_translation_revisions,
    public.ebook_sheet_profiles,
    public.ebook_audio_tracks
TO authenticated;

CREATE POLICY ebook_series__select__visible_or_editor ON public.ebook_series
    FOR SELECT TO authenticated
    USING ((status = 'published' AND deleted_at IS NULL) OR (SELECT public.fc_accounts_check_permission('stories.edit')));

CREATE POLICY ebooks__select__visible_or_editor ON public.ebooks
    FOR SELECT TO authenticated
    USING ((is_visible AND access_mode = 'public_authenticated') OR (SELECT public.fc_accounts_check_permission('stories.edit')));

CREATE POLICY ebook_translation_languages__select__visible_or_editor ON public.ebook_translation_languages
    FOR SELECT TO authenticated
    USING (
        (is_visible AND EXISTS (
            SELECT 1 FROM public.ebooks b
            WHERE b.id = ebook_id AND b.is_visible AND b.access_mode = 'public_authenticated'
        ))
        OR (SELECT public.fc_accounts_check_permission('stories.edit'))
    );

CREATE POLICY ebook_deck_links__select__visible_or_editor ON public.ebook_deck_links
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.ebooks b
            JOIN public.ebook_translation_languages tl
              ON tl.ebook_id = b.id AND tl.language_id = ebook_deck_links.translation_language_id
            WHERE b.id = ebook_deck_links.ebook_id
              AND b.is_visible AND b.access_mode = 'public_authenticated'
              AND tl.is_visible
        )
        OR (SELECT public.fc_accounts_check_permission('stories.edit'))
    );

CREATE POLICY ebook_chapters__select__visible_or_editor ON public.ebook_chapters
    FOR SELECT TO authenticated
    USING (
        (is_visible AND EXISTS (
            SELECT 1 FROM public.ebooks b
            WHERE b.id = ebook_id AND b.is_visible AND b.access_mode = 'public_authenticated'
        ))
        OR (SELECT public.fc_accounts_check_permission('stories.edit'))
    );

CREATE POLICY ebook_chapter_revisions__select__visible_or_editor ON public.ebook_chapter_revisions
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.ebook_chapters c
            JOIN public.ebooks b ON b.id = c.ebook_id
            WHERE c.id = ebook_chapter_revisions.chapter_id
              AND c.is_visible
              AND b.is_visible AND b.access_mode = 'public_authenticated'
              AND (
                  c.published_revision_id = ebook_chapter_revisions.id
                  OR EXISTS (
                      SELECT 1 FROM public.user_ebook_answers a
                      WHERE a.revision_id = ebook_chapter_revisions.id
                        AND a.user_id = (SELECT auth.uid())
                  )
              )
        )
        OR (SELECT public.fc_accounts_check_permission('stories.edit'))
    );

CREATE POLICY ebook_chapter_translation_revisions__select__visible_or_editor ON public.ebook_chapter_translation_revisions
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.ebook_chapters c
            JOIN public.ebooks b ON b.id = c.ebook_id
            JOIN public.ebook_translation_languages tl
              ON tl.ebook_id = b.id AND tl.language_id = ebook_chapter_translation_revisions.language_id
            WHERE c.id = ebook_chapter_translation_revisions.chapter_id
              AND c.is_visible
              AND b.is_visible AND b.access_mode = 'public_authenticated'
              AND tl.is_visible
              AND (
                  c.published_revision_id = ebook_chapter_translation_revisions.revision_id
                  OR EXISTS (
                      SELECT 1 FROM public.user_ebook_answers a
                      WHERE a.revision_id = ebook_chapter_translation_revisions.revision_id
                        AND a.user_id = (SELECT auth.uid())
                  )
              )
        )
        OR (SELECT public.fc_accounts_check_permission('stories.edit'))
    );

CREATE POLICY ebook_sheet_profiles__select__visible_or_editor ON public.ebook_sheet_profiles
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.ebook_chapter_revisions r
            JOIN public.ebook_chapters c ON c.id = r.chapter_id
            JOIN public.ebooks b ON b.id = c.ebook_id
            WHERE r.id = ebook_sheet_profiles.revision_id
              AND c.is_visible
              AND b.is_visible AND b.access_mode = 'public_authenticated'
              AND (
                  c.published_revision_id = r.id
                  OR EXISTS (
                      SELECT 1 FROM public.user_ebook_answers a
                      WHERE a.revision_id = r.id
                        AND a.user_id = (SELECT auth.uid())
                  )
              )
        )
        OR (SELECT public.fc_accounts_check_permission('stories.edit'))
    );

CREATE POLICY ebook_audio_tracks__select__visible_or_editor ON public.ebook_audio_tracks
    FOR SELECT TO authenticated
    USING (
        (
            EXISTS (
                SELECT 1 FROM public.ebooks b
                WHERE b.id = ebook_audio_tracks.ebook_id
                  AND b.is_visible AND b.access_mode = 'public_authenticated'
            )
            AND (
                ebook_audio_tracks.chapter_id IS NULL
                OR EXISTS (
                    SELECT 1 FROM public.ebook_chapters c
                    WHERE c.id = ebook_audio_tracks.chapter_id AND c.is_visible
                )
            )
        )
        OR (SELECT public.fc_accounts_check_permission('stories.edit'))
    );

-- Learner offline-first tables: strict own-user RLS; no hard DELETE (tombstones via deleted_at).
GRANT SELECT, INSERT, UPDATE ON TABLE
    public.user_ebook_library,
    public.user_ebook_book_progress,
    public.user_ebook_chapter_progress,
    public.user_ebook_answers
TO authenticated;

CREATE POLICY user_ebook_library__select__owner ON public.user_ebook_library
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_ebook_library__insert__owner ON public.user_ebook_library
    FOR INSERT TO authenticated WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            (SELECT public.fc_accounts_check_permission('stories.edit'))
            OR EXISTS (
                SELECT 1 FROM public.ebooks b
                WHERE b.id = user_ebook_library.ebook_id
                  AND b.access_mode = 'public_authenticated'
                  AND b.published_at IS NOT NULL
                  AND (user_ebook_library.deleted_at IS NOT NULL OR b.is_visible)
            )
        )
    );
CREATE POLICY user_ebook_library__update__owner ON public.user_ebook_library
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            (SELECT public.fc_accounts_check_permission('stories.edit'))
            OR EXISTS (
                SELECT 1 FROM public.ebooks b
                WHERE b.id = user_ebook_library.ebook_id
                  AND b.access_mode = 'public_authenticated'
                  AND b.published_at IS NOT NULL
                  AND (user_ebook_library.deleted_at IS NOT NULL OR b.is_visible)
            )
        )
    );

CREATE POLICY user_ebook_book_progress__select__owner ON public.user_ebook_book_progress
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_ebook_book_progress__insert__owner ON public.user_ebook_book_progress
    FOR INSERT TO authenticated WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            (SELECT public.fc_accounts_check_permission('stories.edit'))
            OR EXISTS (
                SELECT 1 FROM public.ebooks b
                WHERE b.id = user_ebook_book_progress.ebook_id
                  AND b.access_mode = 'public_authenticated'
                  AND b.published_at IS NOT NULL
            )
        )
    );
CREATE POLICY user_ebook_book_progress__update__owner ON public.user_ebook_book_progress
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            (SELECT public.fc_accounts_check_permission('stories.edit'))
            OR EXISTS (
                SELECT 1 FROM public.ebooks b
                WHERE b.id = user_ebook_book_progress.ebook_id
                  AND b.access_mode = 'public_authenticated'
                  AND b.published_at IS NOT NULL
            )
        )
    );

CREATE POLICY user_ebook_chapter_progress__select__owner ON public.user_ebook_chapter_progress
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_ebook_chapter_progress__insert__owner ON public.user_ebook_chapter_progress
    FOR INSERT TO authenticated WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            (SELECT public.fc_accounts_check_permission('stories.edit'))
            OR EXISTS (
                SELECT 1
                FROM public.ebook_chapters c
                JOIN public.ebooks b ON b.id = c.ebook_id
                WHERE c.id = user_ebook_chapter_progress.chapter_id
                  AND b.id = user_ebook_chapter_progress.ebook_id
                  AND b.access_mode = 'public_authenticated'
                  AND b.published_at IS NOT NULL
                  AND c.published_at IS NOT NULL
            )
        )
    );
CREATE POLICY user_ebook_chapter_progress__update__owner ON public.user_ebook_chapter_progress
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            (SELECT public.fc_accounts_check_permission('stories.edit'))
            OR EXISTS (
                SELECT 1
                FROM public.ebook_chapters c
                JOIN public.ebooks b ON b.id = c.ebook_id
                WHERE c.id = user_ebook_chapter_progress.chapter_id
                  AND b.id = user_ebook_chapter_progress.ebook_id
                  AND b.access_mode = 'public_authenticated'
                  AND b.published_at IS NOT NULL
                  AND c.published_at IS NOT NULL
            )
        )
    );

CREATE POLICY user_ebook_answers__select__owner ON public.user_ebook_answers
    FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
-- user_ebook_answers INSERT/UPDATE policies are created after Section 5 once fc_ebooks_check_answer_writable exists.

-- ============================================================================
-- 5. Routines (synced verbatim with supabase/schemas/)
-- ============================================================================

CREATE OR REPLACE FUNCTION private.fc_ebooks_set_book_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := new.status = 'published' and new.deleted_at is null
    and exists (
      select 1 from public.ebook_series s
      where s.id = new.series_id and s.status = 'published' and s.deleted_at is null
    );
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_book_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_book_visibility_trigger() is '
domain: ebooks
primary_entity: ebook
purpose: Trigger: compute ebooks.is_visible (published, not deleted, in a published, not deleted series) before an ebook is written
reads: ebook_series
writes: ebooks
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';

CREATE OR REPLACE FUNCTION private.fc_ebooks_sync_book_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.ebooks b set status = b.status
  where b.series_id = new.id
    and b.is_visible is distinct from (
      b.status = 'published' and b.deleted_at is null and new.status = 'published' and new.deleted_at is null
    );
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_sync_book_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_sync_book_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_series
purpose: Trigger: after an ebook series changes status or is deleted, recompute is_visible of its ebooks
reads: ebook_series, ebooks
writes: ebooks
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';

CREATE OR REPLACE FUNCTION private.fc_ebooks_sync_children_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.ebook_chapters c set status = c.status
  where c.ebook_id = new.id
    and c.is_visible is distinct from (
      c.status = 'published' and c.deleted_at is null and c.published_revision_id is not null and new.is_visible
    );
  update public.ebook_translation_languages l set status = l.status
  where l.ebook_id = new.id
    and l.is_visible is distinct from (
      l.status = 'published' and new.is_visible
    );
  return null;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_sync_children_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_sync_children_visibility_trigger() is '
domain: ebooks
primary_entity: ebook
purpose: Trigger: after an ebook changes visibility, recompute is_visible of its chapters and translation languages
reads: ebooks, ebook_chapters, ebook_translation_languages
writes: ebook_chapters, ebook_translation_languages
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';

CREATE OR REPLACE FUNCTION private.fc_ebooks_set_chapter_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := new.status = 'published'
    and new.deleted_at is null
    and new.published_revision_id is not null
    and exists (
      select 1 from public.ebooks b
      where b.id = new.ebook_id and b.is_visible
    );
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_chapter_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_chapter_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_chapter
purpose: Trigger: compute ebook_chapters.is_visible (published, not deleted, has published_revision_id, in a visible ebook) before a chapter is written
reads: ebooks
writes: ebook_chapters
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';

CREATE OR REPLACE FUNCTION private.fc_ebooks_set_translation_language_visibility_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  new.is_visible := new.status = 'published'
    and exists (
      select 1 from public.ebooks b
      where b.id = new.ebook_id and b.is_visible
    );
  return new;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_set_translation_language_visibility_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_set_translation_language_visibility_trigger() is '
domain: ebooks
primary_entity: ebook_translation_language
purpose: Trigger: compute ebook_translation_languages.is_visible (published and parent ebook visible) before a translation language is written
reads: ebooks
writes: ebook_translation_languages
access: trigger
sync_impact: global_ebook_catalogue, ebook_content
';

CREATE OR REPLACE FUNCTION private.fc_ebooks_guard_revision_immutable_trigger() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  raise exception '% is immutable', tg_table_name using errcode = '23514';
end;
$$;

REVOKE ALL ON FUNCTION private.fc_ebooks_guard_revision_immutable_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_ebooks_guard_revision_immutable_trigger() is '
domain: ebooks
primary_entity: ebook_chapter_revision
purpose: Trigger: reject UPDATE and DELETE on immutable ebook revision tables
reads: none
writes: none
access: trigger
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_check_media_in_use(p_media uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.ebook_series s
    where s.cover_media_id = p_media and s.status = 'published' and s.deleted_at is null
  ) or exists (
    select 1 from public.ebooks b
    where b.cover_media_id = p_media and b.status = 'published' and b.deleted_at is null
  ) or exists (
    select 1 from public.ebook_chapter_revisions r
    where r.media_asset_ids @> array[p_media]
      and (
        exists (
          select 1 from public.ebook_chapters c
          where c.published_revision_id = r.id and c.status = 'published' and c.deleted_at is null
        )
        or exists (
          select 1 from public.user_ebook_answers a
          where a.revision_id = r.id
        )
      )
  ) or exists (
    select 1 from public.ebook_audio_tracks t
    where t.media_asset_id = p_media and t.status = 'published'
  )
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_check_media_in_use(p_media uuid) FROM PUBLIC, anon, authenticated;

comment on function public.fc_ebooks_check_media_in_use(p_media uuid) is '
domain: ebooks
primary_entity: media_in_use
purpose: Check whether a media asset is protected by a published ebook series, book, audio track, or published/learner-answered chapter revision (EB12)
reads: ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_audio_tracks, user_ebook_answers
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_check_answer_writable(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid
) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_book public.ebooks;
  v_chapter public.ebook_chapters;
begin
  if v_user_id is null or p_ebook_id is null or p_chapter_id is null or p_revision_id is null then
    return false;
  end if;
  if not exists (
    select 1 from public.ebook_chapter_revisions r
    where r.id = p_revision_id and r.chapter_id = p_chapter_id and r.ebook_id = p_ebook_id
  ) then
    return false;
  end if;
  if public.fc_accounts_check_permission('stories.edit') then
    return true;
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  select * into v_chapter from public.ebook_chapters c where c.id = p_chapter_id;
  if not found or v_book.id is null then
    return false;
  end if;
  if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null then
    return false;
  end if;
  return v_chapter.is_visible
    or exists (
      select 1 from public.user_ebook_answers a
      where a.user_id = v_user_id
        and a.chapter_id = p_chapter_id
        and (a.revision_id = p_revision_id or a.revision_id = v_chapter.published_revision_id)
    );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_check_answer_writable(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_check_answer_writable(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid) TO authenticated;

comment on function public.fc_ebooks_check_answer_writable(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid) is '
domain: ebooks
primary_entity: user_ebook_answers
purpose: Check whether the signed-in caller may write an answer for a given ebook chapter revision (non-recursive RLS & RPC guard against paid/class/draft access and EB12 lock poisoning)
reads: ebooks, ebook_chapters, ebook_chapter_revisions, user_ebook_answers
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION private.fc_media_guard_media_assets_ebook_trigger() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if (tg_op = 'DELETE' or (old.status = 'published' and new.status <> 'published'))
     and public.fc_ebooks_check_media_in_use(old.id) then
    raise exception 'a published ebook, audio track, or revision learners review, uses this file' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

REVOKE ALL ON FUNCTION private.fc_media_guard_media_assets_ebook_trigger() FROM PUBLIC, anon, authenticated;

comment on function private.fc_media_guard_media_assets_ebook_trigger() is '
domain: media
primary_entity: media_assets_ebook
purpose: Trigger: keep a media asset published and undeleted while a published ebook, audio track, or learner-reviewed revision uses it (EB12)
reads: ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_audio_tracks, user_ebook_answers
writes: none
access: trigger
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_series(
  p_id uuid,
  p_slug text,
  p_title text,
  p_description text,
  p_language_id smallint,
  p_cover_media_id uuid,
  p_status text,
  p_sort_order integer
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_slug text := btrim(coalesce(p_slug, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_description text := coalesce(p_description, '');
  v_status text := coalesce(p_status, 'draft');
  v_sort_order integer := coalesce(p_sort_order, 0);
  v_media_status text;
  v_media_kind text;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if char_length(v_slug) not between 1 and 120 then
    raise exception 'series slug must be 1 to 120 characters' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'series title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if p_language_id is null then
    raise exception 'language_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.languages l where l.id = p_language_id) then
    raise exception 'unknown language_id' using errcode = '23503';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if p_cover_media_id is not null then
    select ma.status::text, ma.kind::text into v_media_status, v_media_kind
    from public.media_assets ma
    where ma.id = p_cover_media_id
      and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    for share;
    if not found or v_media_kind <> 'image' then
      raise exception 'cover media must be a system image' using errcode = '23503';
    end if;
    if v_status = 'published' and v_media_status <> 'published' then
      raise exception 'cover media must be published before publishing series' using errcode = '23514';
    end if;
  end if;

  insert into public.ebook_series (id, slug, title, description, language_id, cover_media_id, status, sort_order)
  values (v_id, v_slug, v_title, v_description, p_language_id, p_cover_media_id, v_status, v_sort_order)
  on conflict (id) do update
    set slug = excluded.slug,
        title = excluded.title,
        description = excluded.description,
        language_id = excluded.language_id,
        cover_media_id = excluded.cover_media_id,
        status = excluded.status,
        sort_order = excluded.sort_order,
        deleted_at = null
  returning id into v_id;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_series(p_id uuid, p_slug text, p_title text, p_description text, p_language_id smallint, p_cover_media_id uuid, p_status text, p_sort_order integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_series(p_id uuid, p_slug text, p_title text, p_description text, p_language_id smallint, p_cover_media_id uuid, p_status text, p_sort_order integer) TO authenticated;

comment on function public.fc_ebooks_upsert_series(p_id uuid, p_slug text, p_title text, p_description text, p_language_id smallint, p_cover_media_id uuid, p_status text, p_sort_order integer) is '
domain: ebooks
primary_entity: ebook_series
purpose: Create or update an ebook series with media and status validation
reads: languages, media_assets, ebook_series
writes: ebook_series
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_book(
  p_id uuid,
  p_series_id uuid,
  p_slug text,
  p_title text,
  p_level text,
  p_template_key text,
  p_fidelity_tier text,
  p_source_language_id smallint,
  p_cover_media_id uuid,
  p_access_mode text,
  p_status text
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_slug text := btrim(coalesce(p_slug, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_level text := btrim(coalesce(p_level, ''));
  v_template_key text := btrim(coalesce(p_template_key, ''));
  v_fidelity_tier text := coalesce(p_fidelity_tier, 'crafted');
  v_access_mode text := coalesce(p_access_mode, 'public_authenticated');
  v_status text := coalesce(p_status, 'draft');
  v_media_status text;
  v_media_kind text;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_series_id is null then
    raise exception 'series_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebook_series s where s.id = p_series_id and s.deleted_at is null) then
    raise exception 'unknown ebook series' using errcode = '23503';
  end if;
  if char_length(v_slug) not between 1 and 120 then
    raise exception 'ebook slug must be 1 to 120 characters' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'ebook title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if char_length(v_template_key) not between 1 and 120 then
    raise exception 'template_key must be 1 to 120 characters' using errcode = '22023';
  end if;
  if v_fidelity_tier not in ('crafted', 'reading', 'sheet') then
    raise exception 'unknown fidelity_tier %', v_fidelity_tier using errcode = '22023';
  end if;
  if p_source_language_id is null then
    raise exception 'source_language_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.languages l where l.id = p_source_language_id) then
    raise exception 'unknown source_language_id' using errcode = '23503';
  end if;
  if v_access_mode not in ('public_authenticated', 'class_assigned', 'paid') then
    raise exception 'unknown access_mode %', v_access_mode using errcode = '22023';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if p_cover_media_id is not null then
    select ma.status::text, ma.kind::text into v_media_status, v_media_kind
    from public.media_assets ma
    where ma.id = p_cover_media_id
      and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    for share;
    if not found or v_media_kind <> 'image' then
      raise exception 'cover media must be a system image' using errcode = '23503';
    end if;
    if v_status = 'published' and v_media_status <> 'published' then
      raise exception 'cover media must be published before publishing ebook' using errcode = '23514';
    end if;
  end if;

  insert into public.ebooks (
    id, series_id, slug, title, level, template_key, fidelity_tier,
    source_language_id, cover_media_id, access_mode, status, published_at
  ) values (
    v_id, p_series_id, v_slug, v_title, v_level, v_template_key, v_fidelity_tier,
    p_source_language_id, p_cover_media_id, v_access_mode, v_status,
    case when v_status = 'published' then now() else null end
  )
  on conflict (id) do update
    set series_id = excluded.series_id,
        slug = excluded.slug,
        title = excluded.title,
        level = excluded.level,
        template_key = excluded.template_key,
        fidelity_tier = excluded.fidelity_tier,
        source_language_id = excluded.source_language_id,
        cover_media_id = excluded.cover_media_id,
        access_mode = excluded.access_mode,
        status = excluded.status,
        published_at = case
          when excluded.status = 'published' then coalesce(public.ebooks.published_at, now())
          else public.ebooks.published_at
        end,
        deleted_at = null
  returning id into v_id;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_book(p_id uuid, p_series_id uuid, p_slug text, p_title text, p_level text, p_template_key text, p_fidelity_tier text, p_source_language_id smallint, p_cover_media_id uuid, p_access_mode text, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_book(p_id uuid, p_series_id uuid, p_slug text, p_title text, p_level text, p_template_key text, p_fidelity_tier text, p_source_language_id smallint, p_cover_media_id uuid, p_access_mode text, p_status text) TO authenticated;

comment on function public.fc_ebooks_upsert_book(p_id uuid, p_series_id uuid, p_slug text, p_title text, p_level text, p_template_key text, p_fidelity_tier text, p_source_language_id smallint, p_cover_media_id uuid, p_access_mode text, p_status text) is '
domain: ebooks
primary_entity: ebook
purpose: Create or update an ebook within a series with template, access mode, media and status validation
reads: ebook_series, languages, media_assets, ebooks
writes: ebooks
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_set_translation_language(
  p_ebook_id uuid,
  p_language_id smallint,
  p_status text,
  p_position integer
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_status text := coalesce(p_status, 'draft');
  v_position integer := coalesce(p_position, 0);
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null or p_language_id is null then
    raise exception 'ebook_id and language_id are required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if not exists (select 1 from public.languages l where l.id = p_language_id) then
    raise exception 'unknown language_id' using errcode = '23503';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if v_position < 0 then
    raise exception 'position must be non-negative' using errcode = '22023';
  end if;

  insert into public.ebook_translation_languages (ebook_id, language_id, status, position)
  values (p_ebook_id, p_language_id, v_status, v_position)
  on conflict (ebook_id, language_id) do update
    set status = excluded.status,
        position = excluded.position;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) TO authenticated;

comment on function public.fc_ebooks_set_translation_language(p_ebook_id uuid, p_language_id smallint, p_status text, p_position integer) is '
domain: ebooks
primary_entity: ebook_translation_language
purpose: Upsert a translation language and its publish status and ordering for an ebook
reads: ebooks, languages
writes: ebook_translation_languages
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_chapter(
  p_id uuid,
  p_ebook_id uuid,
  p_chapter_number integer,
  p_title text,
  p_page_label_range text,
  p_status text
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_title text := btrim(coalesce(p_title, ''));
  v_page_label_range text := btrim(coalesce(p_page_label_range, ''));
  v_status text := coalesce(p_status, 'draft');
  v_existing_ebook_id uuid;
  v_existing_revision_id uuid;
  v_rev_media_ids uuid[];
  v_distinct_media_ids uuid[];
  v_published_media_count integer;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if p_chapter_number is null or p_chapter_number < 0 then
    raise exception 'chapter_number must be non-negative' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 200 then
    raise exception 'chapter title must be 1 to 200 characters' using errcode = '22023';
  end if;
  if v_status not in ('draft', 'published', 'archived') then
    raise exception 'unknown status %', v_status using errcode = '22023';
  end if;
  if p_id is not null then
    select c.ebook_id, c.published_revision_id into v_existing_ebook_id, v_existing_revision_id
    from public.ebook_chapters c
    where c.id = p_id
    for update;
    if found and v_existing_ebook_id <> p_ebook_id then
      raise exception 'cannot move an existing chapter to another ebook' using errcode = '22023';
    end if;
  end if;
  if v_status = 'published' then
    if v_existing_revision_id is null then
      raise exception 'publish a chapter revision before setting status to published' using errcode = '23514';
    end if;
    select r.media_asset_ids into v_rev_media_ids
    from public.ebook_chapter_revisions r
    where r.id = v_existing_revision_id;
    if array_position(coalesce(v_rev_media_ids, '{}'::uuid[]), null) is not null then
      raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
    end if;
    v_distinct_media_ids := array(
      select distinct m from unnest(coalesce(v_rev_media_ids, '{}'::uuid[])) as m order by m
    );
    if cardinality(v_distinct_media_ids) > 0 then
      perform ma.id
      from public.media_assets ma
      where ma.id = any (v_distinct_media_ids)
      order by ma.id
      for share;

      select count(*) into v_published_media_count
      from public.media_assets ma
      where ma.id = any (v_distinct_media_ids)
        and ma.status = 'published'
        and ma.owner_user_id is null
        and ma.owner_org_id is null
        and ma.purpose is null;

      if v_published_media_count <> cardinality(v_distinct_media_ids) then
        raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
      end if;
    end if;
  end if;

  insert into public.ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, status)
  values (v_id, p_ebook_id, p_chapter_number, v_title, v_page_label_range, v_status)
  on conflict (id) do update
    set chapter_number = excluded.chapter_number,
        title = excluded.title,
        page_label_range = excluded.page_label_range,
        status = excluded.status,
        published_at = case
          when excluded.status = 'published' then coalesce(public.ebook_chapters.published_at, now())
          else public.ebook_chapters.published_at
        end,
        deleted_at = null
  returning id into v_id;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) TO authenticated;

comment on function public.fc_ebooks_upsert_chapter(p_id uuid, p_ebook_id uuid, p_chapter_number integer, p_title text, p_page_label_range text, p_status text) is '
domain: ebooks
primary_entity: ebook_chapter
purpose: Create or update an ebook chapter metadata row; forbids reparenting and re-verifies published revision media under FOR SHARE lock before re-publishing
reads: ebooks, ebook_chapters, ebook_chapter_revisions, media_assets
writes: ebook_chapters
access: authenticated (content editor)
sync_impact: global_ebook_catalogue
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_save_chapter_draft(
  p_chapter_id uuid,
  p_schema_version integer,
  p_min_template_version text,
  p_document_json jsonb,
  p_draft_translations_json jsonb,
  p_media_asset_ids uuid[],
  p_candidate_hash text
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_schema_version integer := coalesce(p_schema_version, 1);
  v_min_template_version text := coalesce(nullif(btrim(coalesce(p_min_template_version, '')), ''), '1.0.0');
  v_translations jsonb := coalesce(p_draft_translations_json, '{}'::jsonb);
  v_media_ids uuid[] := coalesce(p_media_asset_ids, '{}'::uuid[]);
  v_candidate_hash text := btrim(coalesce(p_candidate_hash, ''));
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_chapter_id is null then
    raise exception 'chapter_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebook_chapters c where c.id = p_chapter_id and c.deleted_at is null) then
    raise exception 'unknown chapter' using errcode = '23503';
  end if;
  if v_schema_version < 1 then
    raise exception 'schema_version must be at least 1' using errcode = '22023';
  end if;
  if p_document_json is null or jsonb_typeof(p_document_json) <> 'object' then
    raise exception 'document_json must be a JSON object' using errcode = '22023';
  end if;
  if jsonb_typeof(v_translations) <> 'object' then
    raise exception 'draft_translations_json must be a JSON object' using errcode = '22023';
  end if;
  if array_position(v_media_ids, null) is not null then
    raise exception 'media_asset_ids must not contain null entries' using errcode = '22023';
  end if;
  if v_candidate_hash = '' then
    raise exception 'candidate_hash is required' using errcode = '22023';
  end if;

  insert into public.ebook_chapter_drafts (
    chapter_id, schema_version, min_template_version, document_json,
    draft_translations_json, media_asset_ids, candidate_hash, updated_by, updated_at
  ) values (
    p_chapter_id, v_schema_version, v_min_template_version, p_document_json,
    v_translations, v_media_ids, v_candidate_hash, (select auth.uid()), now()
  )
  on conflict (chapter_id) do update
    set schema_version = excluded.schema_version,
        min_template_version = excluded.min_template_version,
        document_json = excluded.document_json,
        draft_translations_json = excluded.draft_translations_json,
        media_asset_ids = excluded.media_asset_ids,
        candidate_hash = excluded.candidate_hash,
        updated_by = excluded.updated_by,
        updated_at = now();
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_save_chapter_draft(p_chapter_id uuid, p_schema_version integer, p_min_template_version text, p_document_json jsonb, p_draft_translations_json jsonb, p_media_asset_ids uuid[], p_candidate_hash text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_save_chapter_draft(p_chapter_id uuid, p_schema_version integer, p_min_template_version text, p_document_json jsonb, p_draft_translations_json jsonb, p_media_asset_ids uuid[], p_candidate_hash text) TO authenticated;

comment on function public.fc_ebooks_save_chapter_draft(p_chapter_id uuid, p_schema_version integer, p_min_template_version text, p_document_json jsonb, p_draft_translations_json jsonb, p_media_asset_ids uuid[], p_candidate_hash text) is '
domain: ebooks
primary_entity: ebook_chapter_draft
purpose: Save server-only draft document, translations, media references, and candidate hash for a chapter
reads: ebook_chapters
writes: ebook_chapter_drafts
access: authenticated (content editor)
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_publish_chapter_revision(
  p_chapter_id uuid,
  p_expected_published_revision_id uuid,
  p_candidate_hash text,
  p_idempotency_key text,
  p_audio_tracks jsonb DEFAULT '[]'::jsonb
) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_actor uuid := (select auth.uid());
  v_candidate_hash text := btrim(coalesce(p_candidate_hash, ''));
  v_idempotency_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_audio_tracks jsonb := coalesce(p_audio_tracks, '[]'::jsonb);
  v_chapter public.ebook_chapters;
  v_draft public.ebook_chapter_drafts;
  v_ebook public.ebooks;
  v_existing_rev_id uuid;
  v_existing_rev_chapter_id uuid;
  v_next_rev_num integer;
  v_revision_id uuid;
  v_lang_key text;
  v_lang_val jsonb;
  v_lang_id smallint;
  v_track jsonb;
  v_track_key text;
  v_track_label text;
  v_size_bytes integer;
  v_distinct_media_ids uuid[];
  v_published_media_count integer;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_chapter_id is null then
    raise exception 'chapter_id is required' using errcode = '22023';
  end if;
  if v_candidate_hash = '' then
    raise exception 'candidate_hash is required' using errcode = '22023';
  end if;
  if jsonb_typeof(v_audio_tracks) <> 'array' then
    raise exception 'audio_tracks must be a JSON array' using errcode = '22023';
  end if;

  select * into v_chapter
  from public.ebook_chapters c
  where c.id = p_chapter_id and c.deleted_at is null
  for update;
  if not found then
    raise exception 'unknown chapter' using errcode = '22023';
  end if;

  if v_idempotency_key is not null then
    select r.id, r.chapter_id into v_existing_rev_id, v_existing_rev_chapter_id
    from public.ebook_chapter_revisions r
    where r.idempotency_key = v_idempotency_key;
    if found then
      if v_existing_rev_chapter_id = p_chapter_id then
        return v_existing_rev_id;
      end if;
      raise exception 'idempotency_key already used by another chapter' using errcode = '23505';
    end if;
  end if;

  select * into v_draft
  from public.ebook_chapter_drafts d
  where d.chapter_id = p_chapter_id
  for update;
  if not found then
    raise exception 'chapter draft not found' using errcode = '22023';
  end if;

  if v_draft.candidate_hash is distinct from v_candidate_hash then
    raise exception 'draft candidate_hash mismatch' using errcode = '40001';
  end if;
  if v_chapter.published_revision_id is distinct from p_expected_published_revision_id then
    raise exception 'published_revision_id conflict' using errcode = '40001';
  end if;

  select * into v_ebook from public.ebooks b where b.id = v_chapter.ebook_id;
  if not found then
    raise exception 'unknown parent ebook' using errcode = '23503';
  end if;

  if array_position(coalesce(v_draft.media_asset_ids, '{}'::uuid[]), null) is not null then
    raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
  end if;
  v_distinct_media_ids := array(
    select distinct m from unnest(coalesce(v_draft.media_asset_ids, '{}'::uuid[])) as m order by m
  );
  if cardinality(v_distinct_media_ids) > 0 then
    perform ma.id
    from public.media_assets ma
    where ma.id = any (v_distinct_media_ids)
    order by ma.id
    for share;

    select count(*) into v_published_media_count
    from public.media_assets ma
    where ma.id = any (v_distinct_media_ids)
      and ma.status = 'published'
      and ma.owner_user_id is null
      and ma.owner_org_id is null
      and ma.purpose is null;

    if v_published_media_count <> cardinality(v_distinct_media_ids) then
      raise exception 'all media assets in a published revision must be published system assets' using errcode = '23514';
    end if;
  end if;

  select coalesce(max(r.revision_number), 0) + 1 into v_next_rev_num
  from public.ebook_chapter_revisions r
  where r.chapter_id = p_chapter_id;

  insert into public.ebook_chapter_revisions (
    chapter_id, ebook_id, revision_number, template_key, schema_version,
    min_template_version, document_json, media_asset_ids, content_hash,
    idempotency_key, published_by, published_at
  ) values (
    p_chapter_id, v_chapter.ebook_id, v_next_rev_num, v_ebook.template_key, v_draft.schema_version,
    v_draft.min_template_version, v_draft.document_json, v_draft.media_asset_ids, v_draft.candidate_hash,
    v_idempotency_key, v_actor, now()
  )
  returning id into v_revision_id;

  for v_lang_key, v_lang_val in
    select e.key, e.value from jsonb_each(v_draft.draft_translations_json) as e
  loop
    v_lang_id := null;
    if v_lang_key ~ '^[0-9]+$' then
      select l.id into v_lang_id from public.languages l where l.id = v_lang_key::smallint;
    else
      select l.id into v_lang_id from public.languages l where l.code = v_lang_key;
    end if;
    if v_lang_id is null then
      raise exception 'unknown translation language %', v_lang_key using errcode = '23503';
    end if;
    insert into public.ebook_chapter_translation_revisions (
      revision_id, chapter_id, ebook_id, language_id, translations_json, published_at
    ) values (
      v_revision_id, p_chapter_id, v_chapter.ebook_id, v_lang_id, v_lang_val, now()
    );
  end loop;

  for v_track in select value from jsonb_array_elements(v_audio_tracks) loop
    v_track_key := btrim(coalesce(v_track ->> 'track_key', v_track ->> 'trackKey', ''));
    if char_length(v_track_key) not between 1 and 120 then
      raise exception 'audio track entry requires track_key (1..120 chars)' using errcode = '22023';
    end if;
    v_track_label := btrim(coalesce(v_track ->> 'label', ''));
    insert into public.ebook_audio_tracks (
      id, ebook_id, chapter_id, track_key, label, status, updated_by
    ) values (
      v_chapter.ebook_id::text || ':' || v_track_key,
      v_chapter.ebook_id,
      p_chapter_id,
      v_track_key,
      v_track_label,
      'pending',
      v_actor
    )
    on conflict (ebook_id, track_key) do update
      set chapter_id = coalesce(excluded.chapter_id, public.ebook_audio_tracks.chapter_id),
          label = case when excluded.label <> '' then excluded.label else public.ebook_audio_tracks.label end,
          updated_by = excluded.updated_by;
  end loop;

  v_size_bytes := octet_length(v_draft.document_json::text) + octet_length(v_draft.draft_translations_json::text);

  update public.ebook_chapters
  set published_revision_id = v_revision_id,
      status = 'published',
      estimated_size_bytes = v_size_bytes,
      published_at = coalesce(published_at, now())
  where id = p_chapter_id;

  return v_revision_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_publish_chapter_revision(p_chapter_id uuid, p_expected_published_revision_id uuid, p_candidate_hash text, p_idempotency_key text, p_audio_tracks jsonb) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_publish_chapter_revision(p_chapter_id uuid, p_expected_published_revision_id uuid, p_candidate_hash text, p_idempotency_key text, p_audio_tracks jsonb) TO authenticated;

comment on function public.fc_ebooks_publish_chapter_revision(p_chapter_id uuid, p_expected_published_revision_id uuid, p_candidate_hash text, p_idempotency_key text, p_audio_tracks jsonb) is '
domain: ebooks
primary_entity: ebook_chapter_revision
purpose: Atomically publish an immutable chapter revision and its translations, upsert declared audio track slots while preserving existing attachments, and swap published_revision_id
reads: ebook_chapters, ebook_chapter_drafts, ebooks, media_assets, ebook_chapter_revisions, languages
writes: ebook_chapter_revisions, ebook_chapter_translation_revisions, ebook_audio_tracks, ebook_chapters
access: authenticated (content editor)
sync_impact: global_ebook_catalogue, ebook_content
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_audio_track_slot(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_track_key text,
  p_label text
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_track_key text := btrim(coalesce(p_track_key, ''));
  v_label text := btrim(coalesce(p_label, ''));
  v_id text;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ebooks b where b.id = p_ebook_id and b.deleted_at is null) then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if p_chapter_id is not null and not exists (
    select 1 from public.ebook_chapters c where c.id = p_chapter_id and c.ebook_id = p_ebook_id and c.deleted_at is null
  ) then
    raise exception 'chapter does not belong to ebook' using errcode = '23503';
  end if;
  if char_length(v_track_key) not between 1 and 120 then
    raise exception 'track_key must be 1 to 120 characters' using errcode = '22023';
  end if;

  v_id := p_ebook_id::text || ':' || v_track_key;

  insert into public.ebook_audio_tracks (id, ebook_id, chapter_id, track_key, label, status, updated_by)
  values (v_id, p_ebook_id, p_chapter_id, v_track_key, v_label, 'pending', (select auth.uid()))
  on conflict (ebook_id, track_key) do update
    set chapter_id = coalesce(excluded.chapter_id, public.ebook_audio_tracks.chapter_id),
        label = excluded.label,
        updated_by = excluded.updated_by;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) TO authenticated;

comment on function public.fc_ebooks_upsert_audio_track_slot(p_ebook_id uuid, p_chapter_id uuid, p_track_key text, p_label text) is '
domain: ebooks
primary_entity: ebook_audio_track
purpose: Declare or update an audio track slot for an ebook while preserving any already attached media asset
reads: ebooks, ebook_chapters
writes: ebook_audio_tracks
access: authenticated (content editor)
sync_impact: ebook_content
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_attach_audio_track_media(
  p_ebook_id uuid,
  p_track_key text,
  p_media_asset_id uuid,
  p_duration_ms integer
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_track_key text := btrim(coalesce(p_track_key, ''));
  v_track public.ebook_audio_tracks;
  v_media public.media_assets;
begin
  perform public.fc_accounts_assert_permission('stories.edit');
  if p_ebook_id is null or v_track_key = '' then
    raise exception 'ebook_id and track_key are required' using errcode = '22023';
  end if;

  select * into v_track
  from public.ebook_audio_tracks t
  where t.ebook_id = p_ebook_id and t.track_key = v_track_key
  for update;
  if not found then
    raise exception 'unknown audio track slot' using errcode = '22023';
  end if;

  if p_media_asset_id is null then
    update public.ebook_audio_tracks
    set media_asset_id = null,
        duration_ms = null,
        status = 'pending',
        updated_by = (select auth.uid())
    where id = v_track.id;
    return v_track.id;
  end if;

  if p_duration_ms is not null and p_duration_ms <= 0 then
    raise exception 'duration_ms must be positive' using errcode = '22023';
  end if;

  select * into v_media
  from public.media_assets ma
  where ma.id = p_media_asset_id
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
  for share;
  if not found then
    raise exception 'audio media must be a system asset' using errcode = '23514';
  end if;
  if v_media.status::text <> 'published' then
    raise exception 'audio media must be published before attaching' using errcode = '23514';
  end if;
  if v_media.kind::text <> 'audio' and coalesce(v_media.mime_type, '') not like 'audio/%' then
    raise exception 'attached media must be an audio asset' using errcode = '23514';
  end if;

  update public.ebook_audio_tracks
  set media_asset_id = p_media_asset_id,
      duration_ms = p_duration_ms,
      status = 'published',
      updated_by = (select auth.uid())
  where id = v_track.id;

  return v_track.id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_attach_audio_track_media(p_ebook_id uuid, p_track_key text, p_media_asset_id uuid, p_duration_ms integer) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_attach_audio_track_media(p_ebook_id uuid, p_track_key text, p_media_asset_id uuid, p_duration_ms integer) TO authenticated;

comment on function public.fc_ebooks_attach_audio_track_media(p_ebook_id uuid, p_track_key text, p_media_asset_id uuid, p_duration_ms integer) is '
domain: ebooks
primary_entity: ebook_audio_track
purpose: Plug-and-play attach or detach a published system audio asset to an ebook audio track slot without touching immutable chapter revisions
reads: ebook_audio_tracks, media_assets
writes: ebook_audio_tracks
access: authenticated (content editor)
sync_impact: ebook_content
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_library(
  p_ebook_id uuid,
  p_added_at timestamp with time zone,
  p_deleted_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_added_at timestamptz := least(coalesce(p_added_at, now()), now());
  v_deleted_at timestamptz := case when p_deleted_at is not null then least(p_deleted_at, now()) else null end;
  v_book public.ebooks;
  v_id text;
begin
  if v_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  if not found then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  if not public.fc_accounts_check_permission('stories.edit') then
    if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null then
      raise exception 'ebook is not accessible' using errcode = '42501';
    end if;
    if p_deleted_at is null and not v_book.is_visible then
      raise exception 'ebook is not currently visible' using errcode = '42501';
    end if;
  end if;

  v_id := v_user_id::text || ':' || p_ebook_id::text;

  insert into public.user_ebook_library (id, user_id, ebook_id, added_at, deleted_at)
  values (v_id, v_user_id, p_ebook_id, v_added_at, v_deleted_at)
  on conflict (user_id, ebook_id) do update
    set added_at = excluded.added_at,
        deleted_at = excluded.deleted_at
    where greatest(excluded.added_at, coalesce(excluded.deleted_at, excluded.added_at))
       >= greatest(public.user_ebook_library.added_at, coalesce(public.user_ebook_library.deleted_at, public.user_ebook_library.added_at));

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_library(p_ebook_id uuid, p_added_at timestamp with time zone, p_deleted_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_library(p_ebook_id uuid, p_added_at timestamp with time zone, p_deleted_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_library(p_ebook_id uuid, p_added_at timestamp with time zone, p_deleted_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_library
purpose: Add or soft-remove an accessible ebook in the signed-in learner library with deterministic row id and out-of-order LWW guard
reads: ebooks
writes: user_ebook_library
access: authenticated (own row)
sync_impact: user_ebooks
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_book_progress(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_page_id text,
  p_block_id text,
  p_read_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_read_at timestamptz := least(coalesce(p_read_at, now()), now());
  v_book public.ebooks;
  v_chapter public.ebook_chapters;
  v_is_editor boolean;
  v_id text;
begin
  if v_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null then
    raise exception 'ebook_id is required' using errcode = '22023';
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  if not found then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  v_is_editor := public.fc_accounts_check_permission('stories.edit');
  if not v_is_editor then
    if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null then
      raise exception 'ebook is not accessible' using errcode = '42501';
    end if;
  end if;
  if p_chapter_id is not null then
    select * into v_chapter
    from public.ebook_chapters c
    where c.id = p_chapter_id and c.ebook_id = p_ebook_id;
    if not found then
      raise exception 'chapter does not belong to ebook' using errcode = '23503';
    end if;
    if not v_is_editor and v_chapter.published_at is null then
      raise exception 'chapter is not accessible' using errcode = '42501';
    end if;
  end if;

  v_id := v_user_id::text || ':' || p_ebook_id::text;

  insert into public.user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at)
  values (v_id, v_user_id, p_ebook_id, p_chapter_id, p_page_id, p_block_id, v_read_at)
  on conflict (user_id, ebook_id) do update
    set chapter_id = excluded.chapter_id,
        page_id = excluded.page_id,
        block_id = excluded.block_id,
        read_at = excluded.read_at
    where excluded.read_at >= public.user_ebook_book_progress.read_at;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_book_progress(p_ebook_id uuid, p_chapter_id uuid, p_page_id text, p_block_id text, p_read_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_book_progress(p_ebook_id uuid, p_chapter_id uuid, p_page_id text, p_block_id text, p_read_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_book_progress(p_ebook_id uuid, p_chapter_id uuid, p_page_id text, p_block_id text, p_read_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_book_progress
purpose: Merge book-level reading position for the signed-in learner on an accessible ebook using last-write-wins by read_at
reads: ebooks, ebook_chapters
writes: user_ebook_book_progress
access: authenticated (own row)
sync_impact: user_ebooks
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_chapter_progress(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid,
  p_page_id text,
  p_block_id text,
  p_char_offset integer,
  p_block_position integer,
  p_completion_pct smallint,
  p_read_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_char_offset integer := coalesce(p_char_offset, 0);
  v_block_position integer := coalesce(p_block_position, 0);
  v_completion_pct smallint := coalesce(p_completion_pct, 0);
  v_read_at timestamptz := least(coalesce(p_read_at, now()), now());
  v_book public.ebooks;
  v_chapter public.ebook_chapters;
  v_id text;
begin
  if v_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null or p_chapter_id is null then
    raise exception 'ebook_id and chapter_id are required' using errcode = '22023';
  end if;
  select * into v_book from public.ebooks b where b.id = p_ebook_id;
  if not found then
    raise exception 'unknown ebook' using errcode = '23503';
  end if;
  select * into v_chapter
  from public.ebook_chapters c
  where c.id = p_chapter_id and c.ebook_id = p_ebook_id;
  if not found then
    raise exception 'chapter does not belong to ebook' using errcode = '23503';
  end if;
  if not public.fc_accounts_check_permission('stories.edit') then
    if v_book.access_mode <> 'public_authenticated' or v_book.published_at is null or v_chapter.published_at is null then
      raise exception 'ebook chapter is not accessible' using errcode = '42501';
    end if;
  end if;
  if p_revision_id is not null and not exists (
    select 1 from public.ebook_chapter_revisions r where r.id = p_revision_id and r.chapter_id = p_chapter_id
  ) then
    raise exception 'revision does not belong to chapter' using errcode = '23503';
  end if;
  if v_char_offset < 0 or v_block_position < 0 then
    raise exception 'char_offset and block_position must be non-negative' using errcode = '22023';
  end if;
  if v_completion_pct < 0 or v_completion_pct > 100 then
    raise exception 'completion_pct must be between 0 and 100' using errcode = '22023';
  end if;

  v_id := v_user_id::text || ':' || p_chapter_id::text;

  insert into public.user_ebook_chapter_progress (
    id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id,
    char_offset, block_position, completion_pct, read_at
  ) values (
    v_id, v_user_id, p_ebook_id, p_chapter_id, p_revision_id, p_page_id, p_block_id,
    v_char_offset, v_block_position, v_completion_pct, v_read_at
  )
  on conflict (user_id, chapter_id) do update
    set completion_pct = greatest(public.user_ebook_chapter_progress.completion_pct, excluded.completion_pct),
        revision_id = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.revision_id
          else public.user_ebook_chapter_progress.revision_id
        end,
        page_id = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.page_id
          else public.user_ebook_chapter_progress.page_id
        end,
        block_id = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.block_id
          else public.user_ebook_chapter_progress.block_id
        end,
        char_offset = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.char_offset
          else public.user_ebook_chapter_progress.char_offset
        end,
        block_position = case
          when excluded.read_at >= public.user_ebook_chapter_progress.read_at then excluded.block_position
          else public.user_ebook_chapter_progress.block_position
        end,
        read_at = greatest(public.user_ebook_chapter_progress.read_at, excluded.read_at);

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_chapter_progress(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_page_id text, p_block_id text, p_char_offset integer, p_block_position integer, p_completion_pct smallint, p_read_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_chapter_progress(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_page_id text, p_block_id text, p_char_offset integer, p_block_position integer, p_completion_pct smallint, p_read_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_chapter_progress(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_page_id text, p_block_id text, p_char_offset integer, p_block_position integer, p_completion_pct smallint, p_read_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_chapter_progress
purpose: Merge chapter-level progress for the signed-in learner on an accessible chapter keeping monotonic completion_pct and newest read_at anchor
reads: ebooks, ebook_chapters, ebook_chapter_revisions
writes: user_ebook_chapter_progress
access: authenticated (own row)
sync_impact: user_ebooks
';

CREATE OR REPLACE FUNCTION public.fc_ebooks_upsert_answer(
  p_ebook_id uuid,
  p_chapter_id uuid,
  p_revision_id uuid,
  p_exercise_version integer,
  p_block_id text,
  p_item_id text,
  p_answer_json jsonb,
  p_is_checked boolean,
  p_is_correct boolean,
  p_client_event_at timestamp with time zone,
  p_deleted_at timestamp with time zone
) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user_id uuid := (select auth.uid());
  v_block_id text := btrim(coalesce(p_block_id, ''));
  v_item_id text := btrim(coalesce(p_item_id, ''));
  v_event_at timestamptz := least(coalesce(p_client_event_at, now()), now());
  v_deleted_at timestamptz := case when p_deleted_at is not null then least(p_deleted_at, now()) else null end;
  v_id text;
begin
  if v_user_id is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_ebook_id is null or p_chapter_id is null or p_revision_id is null then
    raise exception 'ebook_id, chapter_id and revision_id are required' using errcode = '22023';
  end if;
  if p_exercise_version is null or p_exercise_version < 1 then
    raise exception 'exercise_version must be at least 1' using errcode = '22023';
  end if;
  if v_block_id = '' or v_item_id = '' then
    raise exception 'block_id and item_id are required' using errcode = '22023';
  end if;
  if position(':' in v_block_id) > 0 or position(':' in v_item_id) > 0 then
    raise exception 'block_id and item_id must not contain colons' using errcode = '22023';
  end if;
  if p_answer_json is null then
    raise exception 'answer_json is required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.ebook_chapter_revisions r
    where r.id = p_revision_id and r.chapter_id = p_chapter_id and r.ebook_id = p_ebook_id
  ) then
    raise exception 'revision does not belong to chapter and ebook' using errcode = '23503';
  end if;
  if not public.fc_ebooks_check_answer_writable(p_ebook_id, p_chapter_id, p_revision_id) then
    raise exception 'ebook chapter revision is not accessible' using errcode = '42501';
  end if;

  v_id := v_user_id::text || ':' || p_chapter_id::text || ':' || v_block_id || ':' || v_item_id || ':' || p_exercise_version::text;

  insert into public.user_ebook_answers (
    id, user_id, ebook_id, chapter_id, revision_id, exercise_version,
    block_id, item_id, answer_json, is_checked, is_correct, client_event_at, deleted_at
  ) values (
    v_id, v_user_id, p_ebook_id, p_chapter_id, p_revision_id, p_exercise_version,
    v_block_id, v_item_id, p_answer_json, coalesce(p_is_checked, false), p_is_correct, v_event_at, v_deleted_at
  )
  on conflict (user_id, chapter_id, block_id, item_id, exercise_version) do update
    set revision_id = excluded.revision_id,
        answer_json = excluded.answer_json,
        is_checked = excluded.is_checked,
        is_correct = excluded.is_correct,
        client_event_at = excluded.client_event_at,
        deleted_at = excluded.deleted_at
    where excluded.client_event_at >= public.user_ebook_answers.client_event_at;

  return v_id;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ebooks_upsert_answer(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ebooks_upsert_answer(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone) TO authenticated;

comment on function public.fc_ebooks_upsert_answer(p_ebook_id uuid, p_chapter_id uuid, p_revision_id uuid, p_exercise_version integer, p_block_id text, p_item_id text, p_answer_json jsonb, p_is_checked boolean, p_is_correct boolean, p_client_event_at timestamp with time zone, p_deleted_at timestamp with time zone) is '
domain: ebooks
primary_entity: user_ebook_answers
purpose: Merge an offline-first learner exercise answer on an accessible revision scoped by (user_id, chapter_id, block_id, item_id, exercise_version) with client_event_at ordering
reads: ebooks, ebook_chapters, ebook_chapter_revisions, user_ebook_answers
writes: user_ebook_answers
access: authenticated (own row)
sync_impact: user_ebooks
';

CREATE OR REPLACE FUNCTION private.fc_media_list_asset_usages_internal(p_asset_id uuid DEFAULT NULL::uuid)
RETURNS TABLE(
  media_asset_id uuid,
  module text,
  entity_type text,
  entity_id uuid,
  entity_label text,
  role text,
  usage_state text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  -- Exams: whole-exam audio
  select
    e.audio_media_id as media_asset_id,
    'exams'::text as module,
    'exam'::text as entity_type,
    e.id as entity_id,
    e.title as entity_label,
    'exam_audio'::text as role,
    case when e.status = 'published' and e.archived_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.exams e
  join public.media_assets ma on ma.id = e.audio_media_id
  where e.audio_media_id is not null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or e.audio_media_id = p_asset_id)

  union all

  -- Exams: published or historical versions still reviewed by non-trial learner attempts
  select distinct
    u.asset_id as media_asset_id,
    'exams'::text as module,
    'exam'::text as entity_type,
    e.id as entity_id,
    e.title as entity_label,
    'exam_version'::text as role,
    case when v.unpublished_at is null then 'published'::text else 'historical'::text end as usage_state
  from public.exam_versions v
  cross join lateral unnest(v.media_ids) as u(asset_id)
  join public.exams e on e.id = v.exam_id
  join public.media_assets ma on ma.id = u.asset_id
  where not v.trial
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (v.unpublished_at is null or exists (
      select 1 from public.exam_attempts a where a.version_id = v.id and not a.trial
    ))
    and (p_asset_id is null or u.asset_id = p_asset_id)

  union all

  -- Exams: question groups / questions / options (mapped to exam when attached, else question_group)
  select distinct
    ref.asset_id as media_asset_id,
    'exams'::text as module,
    case when e.id is not null then 'exam'::text else 'question_group'::text end as entity_type,
    coalesce(e.id, ref.group_id) as entity_id,
    coalesce(e.title, nullif(left(btrim(g.body), 80), ''), g.skill) as entity_label,
    ref.role as role,
    case when e.status = 'published' and e.archived_at is null then 'published'::text else 'draft'::text end as usage_state
  from (
    select g1.id as group_id, g1.media_id as asset_id, 'group_media'::text as role
    from public.question_groups g1
    where g1.media_id is not null and g1.owner_user_id is null and g1.owner_org_id is null
    union all
    select q1.group_id, q1.media_id, 'question_media'::text
    from public.questions q1
    join public.question_groups g2 on g2.id = q1.group_id
    where q1.media_id is not null and g2.owner_user_id is null and g2.owner_org_id is null
    union all
    select q2.group_id, o1.media_id, 'option_media'::text
    from public.question_options o1
    join public.questions q2 on q2.id = o1.question_id
    join public.question_groups g3 on g3.id = q2.group_id
    where o1.media_id is not null and g3.owner_user_id is null and g3.owner_org_id is null
  ) ref
  join public.question_groups g on g.id = ref.group_id
  join public.media_assets ma on ma.id = ref.asset_id
  left join public.exam_items ei on ei.group_id = ref.group_id
  left join public.exams e on e.id = ei.exam_id and e.owner_user_id is null and e.owner_org_id is null
  where ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or ref.asset_id = p_asset_id)

  union all

  -- Stories: story covers
  select
    s.cover_asset_id as media_asset_id,
    'stories'::text as module,
    'story'::text as entity_type,
    s.id as entity_id,
    s.title as entity_label,
    'story_cover'::text as role,
    case when s.status = 'published' and s.deleted_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.stories s
  join public.media_assets ma on ma.id = s.cover_asset_id
  where s.cover_asset_id is not null
    and s.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or s.cover_asset_id = p_asset_id)

  union all

  -- Stories: chapter paragraph images
  select distinct
    p.asset_id as media_asset_id,
    'stories'::text as module,
    'story_chapter'::text as entity_type,
    c.id as entity_id,
    s.title || ' · ' || c.title as entity_label,
    'story_paragraph'::text as role,
    case
      when s.status = 'published' and s.deleted_at is null and c.status = 'published' and c.deleted_at is null then 'published'::text
      else 'draft'::text
    end as usage_state
  from public.story_paragraphs p
  join public.story_chapters c on c.id = p.chapter_id
  join public.stories s on s.id = c.story_id
  join public.media_assets ma on ma.id = p.asset_id
  where p.asset_id is not null
    and p.deleted_at is null and c.deleted_at is null and s.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or p.asset_id = p_asset_id)

  union all

  -- Ebooks: series covers
  select
    es.cover_media_id as media_asset_id,
    'ebooks'::text as module,
    'ebook_series'::text as entity_type,
    es.id as entity_id,
    es.title as entity_label,
    'ebook_series_cover'::text as role,
    case when es.status = 'published' and es.deleted_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.ebook_series es
  join public.media_assets ma on ma.id = es.cover_media_id
  where es.cover_media_id is not null
    and es.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or es.cover_media_id = p_asset_id)

  union all

  -- Ebooks: book covers
  select
    eb.cover_media_id as media_asset_id,
    'ebooks'::text as module,
    'ebook'::text as entity_type,
    eb.id as entity_id,
    eb.title as entity_label,
    'ebook_cover'::text as role,
    case when eb.status = 'published' and eb.deleted_at is null then 'published'::text else 'draft'::text end as usage_state
  from public.ebooks eb
  join public.media_assets ma on ma.id = eb.cover_media_id
  where eb.cover_media_id is not null
    and eb.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or eb.cover_media_id = p_asset_id)

  union all

  -- Ebooks: published or learner-answered historical chapter revisions
  select distinct
    u.asset_id as media_asset_id,
    'ebooks'::text as module,
    'ebook_chapter'::text as entity_type,
    c.id as entity_id,
    eb.title || ' · ' || c.title as entity_label,
    'ebook_chapter_revision'::text as role,
    case
      when c.published_revision_id = r.id and c.status = 'published' and c.deleted_at is null then 'published'::text
      else 'historical'::text
    end as usage_state
  from public.ebook_chapter_revisions r
  cross join lateral unnest(r.media_asset_ids) as u(asset_id)
  join public.ebook_chapters c on c.id = r.chapter_id
  join public.ebooks eb on eb.id = r.ebook_id
  join public.media_assets ma on ma.id = u.asset_id
  where ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (
      (c.published_revision_id = r.id and c.status = 'published' and c.deleted_at is null)
      or exists (select 1 from public.user_ebook_answers a where a.revision_id = r.id)
    )
    and (p_asset_id is null or u.asset_id = p_asset_id)

  union all

  -- Ebooks: server-only chapter drafts
  select distinct
    u.asset_id as media_asset_id,
    'ebooks'::text as module,
    'ebook_chapter'::text as entity_type,
    c.id as entity_id,
    eb.title || ' · ' || c.title as entity_label,
    'ebook_chapter_draft'::text as role,
    'draft'::text as usage_state
  from public.ebook_chapter_drafts d
  cross join lateral unnest(d.media_asset_ids) as u(asset_id)
  join public.ebook_chapters c on c.id = d.chapter_id
  join public.ebooks eb on eb.id = c.ebook_id
  join public.media_assets ma on ma.id = u.asset_id
  where c.deleted_at is null and eb.deleted_at is null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or u.asset_id = p_asset_id)

  union all

  -- Ebooks: plug-and-play audio track bindings
  select
    t.media_asset_id as media_asset_id,
    'ebooks'::text as module,
    case when t.chapter_id is not null then 'ebook_chapter'::text else 'ebook'::text end as entity_type,
    coalesce(t.chapter_id, t.ebook_id) as entity_id,
    case when c.id is not null then eb.title || ' · ' || c.title else eb.title end as entity_label,
    'ebook_audio_track'::text as role,
    case when t.status = 'published' then 'published'::text else 'draft'::text end as usage_state
  from public.ebook_audio_tracks t
  join public.ebooks eb on eb.id = t.ebook_id
  left join public.ebook_chapters c on c.id = t.chapter_id
  join public.media_assets ma on ma.id = t.media_asset_id
  where t.media_asset_id is not null
    and ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or t.media_asset_id = p_asset_id)

  union all

  -- Explicit usages registered by future domains (e.g. ebooks)
  select
    u.media_asset_id,
    u.module,
    u.entity_type,
    u.entity_id,
    u.entity_label,
    u.role,
    u.usage_state
  from public.media_asset_usages u
  join public.media_assets ma on ma.id = u.media_asset_id
  where ma.owner_user_id is null and ma.owner_org_id is null and ma.purpose is null
    and (p_asset_id is null or u.media_asset_id = p_asset_id);
$$;

REVOKE ALL ON FUNCTION private.fc_media_list_asset_usages_internal(p_asset_id uuid) FROM PUBLIC, anon, authenticated;

comment on function private.fc_media_list_asset_usages_internal(p_asset_id uuid) is '
domain: media
primary_entity: media_asset_usages
purpose: Derive live N:N references of system media assets across exams, stories, ebooks and explicit usage rows
reads: media_assets, exams, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, stories, story_chapters, story_paragraphs, ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_chapter_drafts, ebook_audio_tracks, user_ebook_answers, media_asset_usages
writes: none
access: internal
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_list_context_entities(
  p_module text DEFAULT NULL::text,
  p_search text DEFAULT NULL::text
) RETURNS TABLE(
  module text,
  entity_type text,
  entity_id uuid,
  label text,
  sublabel text,
  media_count bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('media.manage');
  if p_module is not null and p_module not in ('exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module' using errcode = '22023';
  end if;

  return query
  with all_entities as (
    select
      'exams'::text as module,
      'exam'::text as entity_type,
      e.id as entity_id,
      e.title as label,
      e.code as sublabel
    from public.exams e
    where e.owner_user_id is null and e.owner_org_id is null
      and (p_module is null or p_module = 'exams')

    union all

    select
      'stories'::text as module,
      'story'::text as entity_type,
      s.id as entity_id,
      s.title as label,
      s.status as sublabel
    from public.stories s
    where s.deleted_at is null
      and (p_module is null or p_module = 'stories')

    union all

    select
      'stories'::text as module,
      'story_chapter'::text as entity_type,
      c.id as entity_id,
      s.title || ' · ' || c.title as label,
      c.status as sublabel
    from public.story_chapters c
    join public.stories s on s.id = c.story_id
    where c.deleted_at is null and s.deleted_at is null
      and (p_module is null or p_module = 'stories')

    union all

    select
      'ebooks'::text as module,
      'ebook'::text as entity_type,
      eb.id as entity_id,
      eb.title as label,
      eb.status as sublabel
    from public.ebooks eb
    where eb.deleted_at is null
      and (p_module is null or p_module = 'ebooks')

    union all

    select
      'ebooks'::text as module,
      'ebook_chapter'::text as entity_type,
      c.id as entity_id,
      eb.title || ' · ' || c.title as label,
      c.status as sublabel
    from public.ebook_chapters c
    join public.ebooks eb on eb.id = c.ebook_id
    where c.deleted_at is null and eb.deleted_at is null
      and (p_module is null or p_module = 'ebooks')

    union all

    select
      'curated'::text as module,
      'curated_deck'::text as entity_type,
      d.id as entity_id,
      coalesce(nullif(d.first_name, ''), d.second_name) as label,
      d.status as sublabel
    from public.curated_decks d
    where d.parent_id is null
      and (p_module is null or p_module = 'curated')
  ),
  counts as (
    select
      x.entity_type,
      x.entity_id,
      count(distinct x.asset_id)::bigint as media_count
    from (
      select a.context_entity_type as entity_type, a.context_entity_id as entity_id, a.id as asset_id
      from public.media_assets a
      where a.owner_user_id is null and a.owner_org_id is null and a.purpose is null
        and a.context_entity_type is not null and a.context_entity_id is not null
      union
      select u.entity_type, u.entity_id, u.media_asset_id as asset_id
      from private.fc_media_list_asset_usages_internal(null) u
    ) x
    group by x.entity_type, x.entity_id
  )
  select
    e.module,
    e.entity_type,
    e.entity_id,
    e.label,
    e.sublabel,
    coalesce(c.media_count, 0)::bigint as media_count
  from all_entities e
  left join counts c on c.entity_type = e.entity_type and c.entity_id = e.entity_id
  where coalesce(p_search, '') = '' or e.label ilike v_like or coalesce(e.sublabel, '') ilike v_like
  order by e.module, e.entity_type, lower(e.label)
  limit 200;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_context_entities(p_module text, p_search text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_context_entities(p_module text, p_search text) TO authenticated;

comment on function public.fc_media_list_context_entities(p_module text, p_search text) is '
domain: media
primary_entity: media_context_entities
purpose: List selectable module entities (exams, stories, ebooks, chapters, curated decks) with media counts for Admin media filtering and upload context
reads: exams, stories, story_chapters, ebooks, ebook_chapters, curated_decks, media_assets, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_list_media_page(
  p_search text DEFAULT NULL::text,
  p_kind text DEFAULT NULL::text,
  p_state text DEFAULT NULL::text,
  p_sort text DEFAULT 'created_desc'::text,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_module text DEFAULT NULL::text,
  p_entity_type text DEFAULT NULL::text,
  p_entity_id uuid DEFAULT NULL::uuid,
  p_usage text DEFAULT NULL::text
) RETURNS TABLE(
  id uuid,
  object_path text,
  kind text,
  mime_type text,
  size_bytes bigint,
  original_name text,
  status text,
  created_at timestamp with time zone,
  module text,
  context_entity_type text,
  context_entity_id uuid,
  context_entity_label text,
  usage_count integer,
  published_usage_count integer,
  total bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
declare
  v_sort text := coalesce(p_sort, 'created_desc');
  v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform public.fc_accounts_assert_permission('media.manage');
  if v_sort not in ('created_asc', 'created_desc', 'name_asc', 'name_desc', 'size_asc', 'size_desc') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  if p_state is not null and p_state not in ('draft', 'published') then
    raise exception 'unknown state' using errcode = '22023';
  end if;
  if p_module is not null and p_module not in ('unclassified', 'exams', 'stories', 'ebooks', 'curated', 'shared') then
    raise exception 'unknown module' using errcode = '22023';
  end if;
  if (p_entity_type is null) <> (p_entity_id is null) then
    raise exception 'entity type and entity id must be set together' using errcode = '22023';
  end if;
  if p_usage is not null and p_usage not in ('unused', 'in_draft', 'in_use') then
    raise exception 'unknown usage filter' using errcode = '22023';
  end if;

  return query
  with usage_stats as (
    select
      u.media_asset_id,
      count(*)::integer as usage_count,
      count(*) filter (where u.usage_state in ('published', 'historical'))::integer as published_usage_count
    from private.fc_media_list_asset_usages_internal(null) u
    group by u.media_asset_id
  ),
  filtered as (
    select
      a.id,
      a.object_path,
      a.kind::text as kind,
      a.mime_type,
      a.size_bytes::bigint as size_bytes,
      a.original_name,
      a.status::text as status,
      a.created_at,
      a.module,
      a.context_entity_type,
      a.context_entity_id,
      case a.context_entity_type
        when 'exam' then (select e.title from public.exams e where e.id = a.context_entity_id)
        when 'story' then (select s.title from public.stories s where s.id = a.context_entity_id)
        when 'story_chapter' then (
          select s.title || ' · ' || c.title
          from public.story_chapters c
          join public.stories s on s.id = c.story_id
          where c.id = a.context_entity_id
        )
        when 'ebook' then (select eb.title from public.ebooks eb where eb.id = a.context_entity_id)
        when 'ebook_chapter' then (
          select eb.title || ' · ' || c.title
          from public.ebook_chapters c
          join public.ebooks eb on eb.id = c.ebook_id
          where c.id = a.context_entity_id
        )
        when 'curated_deck' then (
          select coalesce(nullif(d.first_name, ''), d.second_name)
          from public.curated_decks d
          where d.id = a.context_entity_id
        )
        else null
      end as context_entity_label,
      coalesce(us.usage_count, 0)::integer as usage_count,
      coalesce(us.published_usage_count, 0)::integer as published_usage_count
    from public.media_assets a
    left join usage_stats us on us.media_asset_id = a.id
    where a.owner_user_id is null
      and a.owner_org_id is null
      and a.purpose is null
      and (coalesce(p_search, '') = '' or a.original_name ilike v_like)
      and (p_kind is null or a.kind::text = p_kind)
      and (p_state is null or a.status::text = p_state)
      and (
        p_module is null
        or (p_module = 'unclassified' and a.module is null)
        or (p_module <> 'unclassified' and a.module = p_module)
      )
      and (
        p_entity_id is null
        or (a.context_entity_type = p_entity_type and a.context_entity_id = p_entity_id)
        or exists (
          select 1
          from private.fc_media_list_asset_usages_internal(a.id) u
          where u.entity_type = p_entity_type and u.entity_id = p_entity_id
        )
      )
      and (
        p_usage is null
        or (p_usage = 'unused' and coalesce(us.usage_count, 0) = 0)
        or (p_usage = 'in_draft' and coalesce(us.usage_count, 0) > 0 and coalesce(us.published_usage_count, 0) = 0)
        or (p_usage = 'in_use' and coalesce(us.published_usage_count, 0) > 0)
      )
  )
  select
    f.id,
    f.object_path,
    f.kind,
    f.mime_type,
    f.size_bytes,
    f.original_name,
    f.status,
    f.created_at,
    f.module,
    f.context_entity_type,
    f.context_entity_id,
    f.context_entity_label,
    f.usage_count,
    f.published_usage_count,
    count(*) over () as total
  from filtered f
  order by
    case when v_sort = 'created_asc' then f.created_at end asc,
    case when v_sort = 'name_asc' then lower(f.original_name) end asc,
    case when v_sort = 'name_desc' then lower(f.original_name) end desc,
    case when v_sort = 'size_asc' then f.size_bytes end asc,
    case when v_sort = 'size_desc' then f.size_bytes end desc,
    f.created_at desc, f.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer, p_module text, p_entity_type text, p_entity_id uuid, p_usage text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer, p_module text, p_entity_type text, p_entity_id uuid, p_usage text) TO authenticated;

comment on function public.fc_media_list_media_page(p_search text, p_kind text, p_state text, p_sort text, p_limit integer, p_offset integer, p_module text, p_entity_type text, p_entity_id uuid, p_usage text) is '
domain: media
primary_entity: media
purpose: List system library files a page at a time with SQL-level search, kind, state, module, entity and usage filters plus live usage counts
reads: media_assets, exams, stories, story_chapters, ebooks, ebook_chapters, curated_decks, exam_versions, exam_attempts, exam_items, question_groups, questions, question_options, story_paragraphs, ebook_series, ebook_chapter_revisions, ebook_chapter_drafts, ebook_audio_tracks, user_ebook_answers, media_asset_usages
writes: none
access: authenticated
sync_impact: none
';

CREATE OR REPLACE FUNCTION public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) RETURNS TABLE(task_id bigint, kind text, object_key text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_asset public.media_assets;
begin
  perform public.fc_media_assert_media_actor(p_actor);
  select * into v_asset from public.media_assets a where a.id = p_id for update;
  if not found then
    raise exception 'unknown media' using errcode = '22023';
  end if;
  if v_asset.status <> 'published' then
    return;
  end if;
  if public.fc_exams_check_media_in_use(p_id) then
    raise exception 'a published exam, or an attempt learners review, uses this file' using errcode = '23514';
  end if;
  if public.fc_stories_check_media_in_use(p_id) then
    raise exception 'a published story shows this file' using errcode = '23514';
  end if;
  if public.fc_ebooks_check_media_in_use(p_id) then
    raise exception 'a published ebook, audio track, or revision learners review, uses this file' using errcode = '23514';
  end if;
  update public.media_assets set status = 'draft', published_at = null where id = p_id;
  insert into public.media_cleanup_tasks (kind, object_key) values ('delete_public_object', v_asset.object_path), ('purge_cdn', v_asset.object_path);
  perform public.fc_admin_write_audit_as(p_actor, 'content.media_unpublished', 'media_asset', p_id::text);
  return query select t.id, t.kind, t.object_key from public.media_cleanup_tasks t
    where t.done_at is null and t.object_key = v_asset.object_path;
end;
$$;

REVOKE ALL ON FUNCTION public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) TO service_role;

comment on function public.fc_media_unpublish_asset(p_actor uuid, p_id uuid) is '
domain: media
primary_entity: asset
purpose: Unpublish asset
reads: media_assets, media_cleanup_tasks, stories, story_chapters, story_paragraphs, ebook_series, ebooks, ebook_chapters, ebook_chapter_revisions, ebook_audio_tracks, user_ebook_answers
writes: media_assets
access: service_role
sync_impact: none
';

CREATE POLICY user_ebook_answers__insert__owner ON public.user_ebook_answers
    FOR INSERT TO authenticated WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (SELECT public.fc_ebooks_check_answer_writable(ebook_id, chapter_id, revision_id))
    );
CREATE POLICY user_ebook_answers__update__owner ON public.user_ebook_answers
    FOR UPDATE TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (SELECT public.fc_ebooks_check_answer_writable(ebook_id, chapter_id, revision_id))
    );

-- ============================================================================
-- 6. Triggers (updated_at, parent-chain visibility, revision immutability, EB12)
-- ============================================================================

CREATE TRIGGER trg_ebook_series__before_update BEFORE UPDATE ON public.ebook_series
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_ebooks__before_update BEFORE UPDATE ON public.ebooks
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_ebook_translation_languages__before_update BEFORE UPDATE ON public.ebook_translation_languages
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_ebook_chapters__before_update BEFORE UPDATE ON public.ebook_chapters
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_ebook_chapter_drafts__before_update BEFORE UPDATE ON public.ebook_chapter_drafts
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_ebook_audio_tracks__before_update BEFORE UPDATE ON public.ebook_audio_tracks
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_user_ebook_library__before_update BEFORE UPDATE ON public.user_ebook_library
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_user_ebook_book_progress__before_update BEFORE UPDATE ON public.user_ebook_book_progress
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_user_ebook_chapter_progress__before_update BEFORE UPDATE ON public.user_ebook_chapter_progress
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();
CREATE TRIGGER trg_user_ebook_answers__before_update BEFORE UPDATE ON public.user_ebook_answers
    FOR EACH ROW EXECUTE FUNCTION private.fc_common_set_updated_at_trigger();

CREATE TRIGGER trg_ebook_series__after_update_visibility AFTER UPDATE OF status, deleted_at ON public.ebook_series
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status OR OLD.deleted_at IS DISTINCT FROM NEW.deleted_at)
    EXECUTE FUNCTION private.fc_ebooks_sync_book_visibility_trigger();
CREATE TRIGGER trg_ebooks__before_write_visibility BEFORE INSERT OR UPDATE ON public.ebooks
    FOR EACH ROW EXECUTE FUNCTION private.fc_ebooks_set_book_visibility_trigger();
CREATE TRIGGER trg_ebooks__after_update_visibility AFTER UPDATE ON public.ebooks
    FOR EACH ROW
    WHEN (OLD.is_visible IS DISTINCT FROM NEW.is_visible)
    EXECUTE FUNCTION private.fc_ebooks_sync_children_visibility_trigger();
CREATE TRIGGER trg_ebook_chapters__before_write_visibility BEFORE INSERT OR UPDATE ON public.ebook_chapters
    FOR EACH ROW EXECUTE FUNCTION private.fc_ebooks_set_chapter_visibility_trigger();
CREATE TRIGGER trg_ebook_translation_languages__before_write_visibility BEFORE INSERT OR UPDATE ON public.ebook_translation_languages
    FOR EACH ROW EXECUTE FUNCTION private.fc_ebooks_set_translation_language_visibility_trigger();

CREATE TRIGGER trg_ebook_chapter_revisions__immutable BEFORE UPDATE OR DELETE ON public.ebook_chapter_revisions
    FOR EACH ROW EXECUTE FUNCTION private.fc_ebooks_guard_revision_immutable_trigger();
CREATE TRIGGER trg_ebook_chapter_translation_revisions__immutable BEFORE UPDATE OR DELETE ON public.ebook_chapter_translation_revisions
    FOR EACH ROW EXECUTE FUNCTION private.fc_ebooks_guard_revision_immutable_trigger();

CREATE TRIGGER media_assets_ebook_guard BEFORE DELETE OR UPDATE OF status ON public.media_assets
    FOR EACH ROW EXECUTE FUNCTION private.fc_media_guard_media_assets_ebook_trigger();

-- ============================================================================
-- 7. PowerSync Publication (all Group A & B tables EXCEPT ebook_chapter_drafts)
-- ============================================================================

ALTER PUBLICATION powersync ADD TABLE
    public.ebook_series,
    public.ebooks,
    public.ebook_translation_languages,
    public.ebook_deck_links,
    public.ebook_chapters,
    public.ebook_chapter_revisions,
    public.ebook_chapter_translation_revisions,
    public.ebook_sheet_profiles,
    public.ebook_audio_tracks,
    public.user_ebook_library,
    public.user_ebook_book_progress,
    public.user_ebook_chapter_progress,
    public.user_ebook_answers;

DO $$
DECLARE
  v_role name;
BEGIN
  FOR v_role IN SELECT r.rolname FROM pg_roles r WHERE r.rolname LIKE 'powersync\_%' LOOP
    EXECUTE format(
      'GRANT SELECT ON TABLE public.ebook_series, public.ebooks, public.ebook_translation_languages, public.ebook_deck_links, public.ebook_chapters, public.ebook_chapter_revisions, public.ebook_chapter_translation_revisions, public.ebook_sheet_profiles, public.ebook_audio_tracks, public.user_ebook_library, public.user_ebook_book_progress, public.user_ebook_chapter_progress, public.user_ebook_answers TO %I',
      v_role
    );
  END LOOP;
END;
$$;
