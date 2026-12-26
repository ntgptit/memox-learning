import { column, Schema, Table } from '@powersync/web'

import { exam_formats, exams, exam_versions, exam_scoring_scales, exam_scoring_bands, exam_version_contents, exam_version_keys, exam_version_transcripts, exam_version_index, exam_attempts, exam_attempt_answers, exam_results, exam_question_marks, exam_mistake_vault, exam_targets } from './schema-exams'
import { curated_decks, curated_cards, curated_deck_tags, content_tags, content_sources, deck_curated_origins, notifications, notification_state, notification_marks, support_conversations, support_messages } from './schema-content'
import { stories, story_tags, story_translation_languages, story_chapters, story_paragraphs, story_paragraph_translations, story_glossary_terms, story_chapter_editions, story_stats, story_chapter_likes, story_chapter_resets, user_story_library, user_story_progress, user_chapter_progress } from './schema-stories'
import { EBOOK_READ_ONLY_TABLES, ebook_series, ebooks, ebook_translation_languages, ebook_deck_links, ebook_chapters, ebook_chapter_revisions, ebook_chapter_translation_revisions, ebook_sheet_profiles, ebook_audio_tracks, user_ebook_library, user_ebook_book_progress, user_ebook_chapter_progress, user_ebook_answers } from './schema-ebooks'

const languages = new Table({
  code: column.text,
  iso639_3: column.text,
  iso639_1: column.text,
  name: column.text,
  native_name: column.text,
  locale: column.text,
  sort_group: column.integer,
  importance: column.integer,
  text_direction: column.text,
  kind: column.text,
  is_active: column.integer,
})

const genders = new Table({ code: column.text, abbreviation: column.text, label_vi: column.text, label_en: column.text, is_active: column.integer })

const language_genders = new Table({ language_id: column.integer, gender_id: column.integer })

const parts_of_speech = new Table({ code: column.text, abbreviation: column.text, label_vi: column.text, label_en: column.text, is_active: column.integer })

const study_games = new Table({ code: column.text, sort_order: column.integer, is_real_game: column.integer })

const timestamps = { created_at: column.text, updated_at: column.text }

const decks = new Table(
  {
    owner_id: column.text,
    parent_id: column.text,
    first_language_id: column.integer,
    second_language_id: column.integer,
    first_name: column.text,
    second_name: column.text,
    author: column.text,
    place: column.text,
    note: column.text,
    link: column.text,
    is_hidden: column.integer,
    illustration_key: column.integer,
    ...timestamps,
  },
  { indexes: { parent: ['parent_id'] } },
)

const cards = new Table(
  { owner_id: column.text, deck_id: column.text, part_of_speech_id: column.integer, ...timestamps },
  { indexes: { deck: ['deck_id'] } },
)

const card_sides = new Table(
  {
    owner_id: column.text,
    card_id: column.text,
    side: column.text,
    text: column.text,
    transcription: column.text,
    example: column.text,
    note: column.text,
    ...timestamps,
  },
  { indexes: { card: ['card_id'] } },
)

const card_side_genders = new Table(
  { owner_id: column.text, card_side_id: column.text, gender_id: column.integer, ...timestamps },
  { indexes: { card_side: ['card_side_id'] } },
)

const srs_box_groups = new Table({ owner_id: column.text, name: column.text, ...timestamps })

const srs_boxes = new Table(
  {
    owner_id: column.text,
    group_id: column.text,
    position: column.integer,
    name: column.text,
    has_custom_name: column.integer,
    review_interval_ms: column.integer,
    progress_percent: column.integer,
    wrong_answer_action: column.text,
    ...timestamps,
  },
  { indexes: { group_position: ['group_id', 'position'] } },
)

const card_progress = new Table(
  {
    owner_id: column.text,
    box_id: column.text,
    attempt_count: column.integer,
    success_count: column.integer,
    is_excluded: column.integer,
    last_answered_at: column.text,
    ...timestamps,
  },
  { indexes: { box: ['box_id'] } },
)

const card_completed_games = new Table(
  { owner_id: column.text, card_id: column.text, game_id: column.integer, ...timestamps },
  { indexes: { card: ['card_id'] } },
)

const card_check_marks = new Table(
  { owner_id: column.text, card_id: column.text, source: column.text, ...timestamps },
  { indexes: { card: ['card_id'] } },
)

const study_days = new Table({
  owner_id: column.text,
  day: column.text,
  device_id: column.text,
  total_ms: column.integer,
  ...timestamps,
})

const study_day_pair_stats = new Table(
  {
    owner_id: column.text,
    study_day_id: column.text,
    lower_language_id: column.integer,
    higher_language_id: column.integer,
    right_count: column.integer,
    wrong_count: column.integer,
    right_repeat_count: column.integer,
    wrong_repeat_count: column.integer,
    learning_ms: column.integer,
    repeating_ms: column.integer,
    ...timestamps,
  },
  { indexes: { study_day: ['study_day_id'] } },
)

const study_day_cards = new Table(
  { owner_id: column.text, pair_stat_id: column.text, card_id: column.text, status: column.text, ...timestamps },
  { indexes: { pair_stat: ['pair_stat_id'] } },
)

const study_sessions = new Table(
  {
    owner_id: column.text,
    study_mode: column.text,
    status: column.text,
    state_schema_version: column.integer,
    state: column.text,
    revision: column.integer,
    started_at: column.text,
    completed_at: column.text,
    ...timestamps,
  },
  { indexes: { status_updated: ['status', 'updated_at'] } },
)

const study_settings = new Table({ owner_id: column.text, shuffle_cards: column.integer, window_size: column.integer, ...timestamps })

const study_game_settings = new Table({ owner_id: column.text, game_id: column.integer, is_enabled: column.integer, ...timestamps })

const user_preferences = new Table({
  owner_id: column.text,
  key: column.text,
  value: column.text,
  changed_at: column.text,
  ...timestamps,
})

const support_marks = new Table({ op: column.text, through: column.text }, { insertOnly: true })

const srs_reminder_receipts_queue = new Table(
  {
    owner_id: column.text,
    kind: column.text,
    at: column.text,
    trigger_due_at: column.integer,
    slot_at: column.integer,
    notification_id: column.text,
    total: column.integer,
    decks: column.text,
  },
  { insertOnly: true },
)

const client_logs = new Table(
  {
    device_id: column.text,
    session_id: column.text,
    occurred_at: column.text,
    level: column.text,
    logger: column.text,
    message: column.text,
    details: column.text,
    context: column.text,
    app_version: column.text,
  },
  { insertOnly: true },
)

export const appSchema = new Schema({
  languages,
  genders,
  language_genders,
  parts_of_speech,
  study_games,
  decks,
  cards,
  card_sides,
  card_side_genders,
  srs_box_groups,
  srs_boxes,
  card_progress,
  card_completed_games,
  card_check_marks,
  study_days,
  study_day_pair_stats,
  study_day_cards,
  study_sessions,
  study_settings,
  study_game_settings,
  user_preferences,
  exam_formats,
  exams,
  exam_versions,
  exam_scoring_scales,
  exam_scoring_bands,
  exam_version_contents,
  exam_version_keys,
  exam_version_transcripts,
  exam_version_index,
  exam_attempts,
  exam_attempt_answers,
  exam_results,
  exam_question_marks,
  exam_mistake_vault,
  exam_targets,
  curated_decks,
  curated_cards,
  curated_deck_tags,
  content_tags,
  content_sources,
  deck_curated_origins,
  notifications,
  notification_state,
  support_conversations,
  support_messages,
  stories,
  story_tags,
  story_translation_languages,
  story_chapters,
  story_paragraphs,
  story_paragraph_translations,
  story_glossary_terms,
  story_chapter_editions,
  user_story_library,
  user_story_progress,
  user_chapter_progress,
  story_stats,
  story_chapter_likes,
  ebook_series,
  ebooks,
  ebook_translation_languages,
  ebook_deck_links,
  ebook_chapters,
  ebook_chapter_revisions,
  ebook_chapter_translation_revisions,
  ebook_sheet_profiles,
  ebook_audio_tracks,
  user_ebook_library,
  user_ebook_book_progress,
  user_ebook_chapter_progress,
  user_ebook_answers,
  client_logs,
  notification_marks,
  support_marks,
  srs_reminder_receipts_queue,
  story_chapter_resets,
})

export type AppDatabase = (typeof appSchema)['types']
export type SyncedTableName = keyof AppDatabase

export const READ_ONLY_TABLES: ReadonlySet<string> = new Set([
  'languages',
  'genders',
  'language_genders',
  'parts_of_speech',
  'study_games',
  'exam_formats',
  'exams',
  'exam_versions',
  'exam_scoring_scales',
  'exam_scoring_bands',
  'exam_version_contents',
  'exam_version_keys',
  'exam_version_transcripts',
  'exam_version_index',
  'curated_decks',
  'curated_cards',
  'curated_deck_tags',
  'content_tags',
  'content_sources',
  'deck_curated_origins',
  'notifications',
  'notification_state',
  'support_conversations',
  'support_messages',
  'stories',
  'story_tags',
  'story_translation_languages',
  'story_chapters',
  'story_paragraphs',
  'story_paragraph_translations',
  'story_glossary_terms',
  'story_chapter_editions',
  'story_stats',
  ...EBOOK_READ_ONLY_TABLES,
])

export const REPORTED_TABLES: readonly string[] = appSchema.tables.filter((table) => !table.insertOnly).map((table) => table.name)
