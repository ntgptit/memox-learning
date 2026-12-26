import { column, Table } from '@powersync/web'

export const stories = new Table({
  title: column.text,
  description: column.text,
  cover_asset_id: column.text,
  illustration_key: column.integer,
  text_language_id: column.integer,
  level_tag_id: column.text,
  is_learnable: column.integer,
  is_completed: column.integer,
  first_published_at: column.text,
  updated_at: column.text,
})

export const story_tags = new Table({ story_id: column.text, tag_id: column.text }, { indexes: { story: ['story_id'] } })

export const story_translation_languages = new Table(
  {
    story_id: column.text,
    language_id: column.integer,
    position: column.integer,
    title: column.text,
    description: column.text,
  },
  { indexes: { story: ['story_id'] } },
)

export const story_chapters = new Table(
  {
    story_id: column.text,
    position: column.integer,
    title: column.text,
    title_translations: column.text,
    word_count: column.integer,
    first_published_at: column.text,
    updated_at: column.text,
  },
  { indexes: { story_position: ['story_id', 'position'] } },
)

export const story_paragraphs = new Table(
  {
    chapter_id: column.text,
    position: column.integer,
    kind: column.text,
    body: column.text,
    asset_id: column.text,
    caption: column.text,
    updated_at: column.text,
  },
  { indexes: { chapter_position: ['chapter_id', 'position'] } },
)

export const story_paragraph_translations = new Table(
  { paragraph_id: column.text, language_id: column.integer, chapter_id: column.text, body: column.text, updated_at: column.text },
  { indexes: { chapter: ['chapter_id'], paragraph_language: ['paragraph_id', 'language_id'] } },
)

export const story_glossary_terms = new Table(
  {
    paragraph_id: column.text,
    chapter_id: column.text,
    language_id: column.integer,
    start_offset: column.integer,
    char_count: column.integer,
    source: column.text,
    card_id: column.text,
    meanings: column.text,
    transcription: column.text,
    part_of_speech_id: column.integer,
    lemma: column.text,
    updated_at: column.text,
  },
  { indexes: { chapter: ['chapter_id'] } },
)

export const story_chapter_editions = new Table(
  {
    chapter_id: column.text,
    story_id: column.text,
    language_id: column.integer,
    published_hash: column.text,
    published_byte_size: column.integer,
    published_at: column.text,
  },
  { indexes: { story_language: ['story_id', 'language_id'] } },
)

export const story_stats = new Table({ like_count: column.integer, reader_count: column.integer, updated_at: column.text })

export const user_story_library = new Table(
  {
    user_id: column.text,
    story_id: column.text,
    added_at: column.text,
    deleted_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { story: ['story_id'] } },
)

export const user_story_progress = new Table(
  {
    user_id: column.text,
    story_id: column.text,
    chapter_id: column.text,
    paragraph_id: column.text,
    char_offset: column.integer,
    paragraph_position: column.integer,
    ratio: column.real,
    read_chapter_ids: column.text,
    read_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { story: ['story_id'] } },
)

export const user_chapter_progress = new Table(
  {
    user_id: column.text,
    story_id: column.text,
    chapter_id: column.text,
    paragraph_id: column.text,
    char_offset: column.integer,
    paragraph_position: column.integer,
    ratio: column.real,
    read_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { story: ['story_id'], chapter: ['chapter_id'] } },
)

export const story_chapter_likes = new Table(
  {
    user_id: column.text,
    story_id: column.text,
    chapter_id: column.text,
    deleted_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { chapter: ['chapter_id'] } },
)

export const story_chapter_resets = new Table({ chapter_id: column.text, reset_at: column.text }, { insertOnly: true })
