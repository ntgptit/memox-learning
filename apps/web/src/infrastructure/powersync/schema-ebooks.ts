import { column, Table } from '@powersync/web'

export const ebook_series = new Table(
  {
    slug: column.text,
    title: column.text,
    description: column.text,
    language_id: column.integer,
    cover_media_id: column.text,
    sort_order: column.integer,
    updated_at: column.text,
  },
  { indexes: { sort: ['sort_order'] } },
)

export const ebooks = new Table(
  {
    series_id: column.text,
    slug: column.text,
    title: column.text,
    level: column.text,
    template_key: column.text,
    fidelity_tier: column.text,
    source_language_id: column.integer,
    cover_media_id: column.text,
    access_mode: column.text,
    published_at: column.text,
    updated_at: column.text,
  },
  { indexes: { series: ['series_id'] } },
)

export const ebook_translation_languages = new Table(
  {
    ebook_id: column.text,
    language_id: column.integer,
    position: column.integer,
    updated_at: column.text,
  },
  { indexes: { ebook_position: ['ebook_id', 'position'] } },
)

export const ebook_deck_links = new Table(
  {
    ebook_id: column.text,
    translation_language_id: column.integer,
    curated_deck_id: column.text,
    created_at: column.text,
  },
  { indexes: { ebook_language: ['ebook_id', 'translation_language_id'] } },
)

export const ebook_chapters = new Table(
  {
    ebook_id: column.text,
    chapter_number: column.integer,
    title: column.text,
    title_translations: column.text,
    page_label_range: column.text,
    published_revision_id: column.text,
    estimated_size_bytes: column.integer,
    published_at: column.text,
    updated_at: column.text,
  },
  { indexes: { ebook_chapter: ['ebook_id', 'chapter_number'] } },
)

export const ebook_chapter_revisions = new Table(
  {
    chapter_id: column.text,
    ebook_id: column.text,
    revision_number: column.integer,
    template_key: column.text,
    schema_version: column.integer,
    min_template_version: column.text,
    document_json: column.text,
    media_asset_ids: column.text,
    content_hash: column.text,
    published_at: column.text,
  },
  { indexes: { ebook: ['ebook_id'], chapter: ['chapter_id'] } },
)

export const ebook_chapter_translation_revisions = new Table(
  {
    revision_id: column.text,
    chapter_id: column.text,
    ebook_id: column.text,
    language_id: column.integer,
    translations_json: column.text,
    published_at: column.text,
  },
  { indexes: { ebook: ['ebook_id'], revision_language: ['revision_id', 'language_id'] } },
)

export const ebook_sheet_profiles = new Table(
  {
    revision_id: column.text,
    ebook_id: column.text,
    page_id: column.text,
    renderer_version: column.text,
    profile_json: column.text,
    checksum: column.text,
    created_at: column.text,
  },
  { indexes: { ebook: ['ebook_id'], revision_page: ['revision_id', 'page_id'] } },
)

export const ebook_audio_tracks = new Table(
  {
    ebook_id: column.text,
    chapter_id: column.text,
    track_key: column.text,
    label: column.text,
    media_asset_id: column.text,
    duration_ms: column.integer,
    status: column.text,
    updated_at: column.text,
  },
  { indexes: { ebook_track: ['ebook_id', 'track_key'], chapter: ['chapter_id'] } },
)

export const user_ebook_library = new Table(
  {
    user_id: column.text,
    ebook_id: column.text,
    added_at: column.text,
    deleted_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { ebook: ['ebook_id'] } },
)

export const user_ebook_book_progress = new Table(
  {
    user_id: column.text,
    ebook_id: column.text,
    chapter_id: column.text,
    page_id: column.text,
    block_id: column.text,
    read_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { ebook: ['ebook_id'] } },
)

export const user_ebook_chapter_progress = new Table(
  {
    user_id: column.text,
    ebook_id: column.text,
    chapter_id: column.text,
    revision_id: column.text,
    page_id: column.text,
    block_id: column.text,
    char_offset: column.integer,
    block_position: column.integer,
    completion_pct: column.integer,
    read_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { ebook: ['ebook_id'], chapter: ['chapter_id'] } },
)

export const user_ebook_answers = new Table(
  {
    user_id: column.text,
    ebook_id: column.text,
    chapter_id: column.text,
    revision_id: column.text,
    exercise_version: column.integer,
    block_id: column.text,
    item_id: column.text,
    answer_json: column.text,
    is_checked: column.integer,
    is_correct: column.integer,
    client_event_at: column.text,
    deleted_at: column.text,
    client_event_id: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { ebook: ['ebook_id'], chapter_block: ['chapter_id', 'block_id'] } },
)

export const EBOOK_READ_ONLY_TABLES: readonly string[] = [
  'ebook_series',
  'ebooks',
  'ebook_translation_languages',
  'ebook_deck_links',
  'ebook_chapters',
  'ebook_chapter_revisions',
  'ebook_chapter_translation_revisions',
  'ebook_sheet_profiles',
  'ebook_audio_tracks',
]
