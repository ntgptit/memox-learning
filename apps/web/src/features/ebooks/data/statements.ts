import { defineStatement, type SqlValue } from '@/infrastructure/powersync/sql-statement'

import insertEbookAnswerSql from './sql/insert-ebook-answer.sql?raw'
import insertEbookAnswerTombstoneSql from './sql/insert-ebook-answer-tombstone.sql?raw'
import insertEbookBookProgressSql from './sql/insert-ebook-book-progress.sql?raw'
import insertEbookChapterProgressSql from './sql/insert-ebook-chapter-progress.sql?raw'
import insertEbookLibraryEntrySql from './sql/insert-ebook-library-entry.sql?raw'
import selectContinueReadingEbooksSql from './sql/select-continue-reading-ebooks.sql?raw'
import selectEbookAnswerByIdSql from './sql/select-ebook-answer-by-id.sql?raw'
import selectEbookAnswerStatsSql from './sql/select-ebook-answer-stats.sql?raw'
import selectEbookAudioTracksSql from './sql/select-ebook-audio-tracks.sql?raw'
import selectEbookBookProgressSql from './sql/select-ebook-book-progress.sql?raw'
import selectEbookByIdSql from './sql/select-ebook-by-id.sql?raw'
import selectEbookCatalogueSql from './sql/select-ebook-catalogue.sql?raw'
import selectEbookChapterAnswersSql from './sql/select-ebook-chapter-answers.sql?raw'
import selectEbookChapterProgressSql from './sql/select-ebook-chapter-progress.sql?raw'
import selectEbookChapterRevisionSql from './sql/select-ebook-chapter-revision.sql?raw'
import selectEbookChapterStatesSql from './sql/select-ebook-chapter-states.sql?raw'
import selectEbookChaptersSql from './sql/select-ebook-chapters.sql?raw'
import selectEbookDeviceCoverageSql from './sql/select-ebook-device-coverage.sql?raw'
import selectEbookLibraryEntrySql from './sql/select-ebook-library-entry.sql?raw'
import selectEbookLocalRevisionIdsSql from './sql/select-ebook-local-revision-ids.sql?raw'
import selectEbookPublishedChapterCoverageSql from './sql/select-ebook-published-chapter-coverage.sql?raw'
import selectEbookRevisionsForBookSql from './sql/select-ebook-revisions-for-book.sql?raw'
import selectEbookSeriesSql from './sql/select-ebook-series.sql?raw'
import selectEbookTranslationLanguagesSql from './sql/select-ebook-translation-languages.sql?raw'
import selectEbookTranslationRevisionsSql from './sql/select-ebook-translation-revisions.sql?raw'
import updateEbookAnswerSql from './sql/update-ebook-answer.sql?raw'
import updateEbookBlockAnswersCheckedSql from './sql/update-ebook-block-answers-checked.sql?raw'
import updateEbookBlockAnswersTombstoneSql from './sql/update-ebook-block-answers-tombstone.sql?raw'
import updateEbookBookProgressSql from './sql/update-ebook-book-progress.sql?raw'
import updateEbookChapterProgressSql from './sql/update-ebook-chapter-progress.sql?raw'
import updateEbookLibraryEntrySql from './sql/update-ebook-library-entry.sql?raw'

export interface EbookSeriesRow {
  id: string
  slug: string
  title: string
  description: string | null
  language_id: number
  cover_media_id: string | null
  sort_order: number
}

export interface EbookCatalogueRow {
  id: string
  series_id: string
  series_title: string
  slug: string
  title: string
  level: string | null
  template_key: string
  fidelity_tier: string
  source_language_id: number
  cover_media_id: string | null
  chapter_count: number
  in_library: number
  last_chapter_id: string | null
  last_read_at: string | null
  completion_pct: number
}

export interface EbookDetailRow extends EbookCatalogueRow {
  series_description: string | null
}

export interface EbookChapterRow {
  id: string
  ebook_id: string
  chapter_number: number
  title: string
  title_translations: string | null
  page_label_range: string | null
  published_revision_id: string | null
  estimated_size_bytes: number | null
  completion_pct: number
  last_read_at: string | null
}

export interface EbookTranslationLanguageRow {
  language_id: number
  code: string
  name: string
  position: number
}

export interface EbookChapterRevisionRow {
  id: string
  chapter_id: string
  ebook_id: string
  revision_number: number
  template_key: string
  schema_version: number
  min_template_version: string | null
  document_json: string
  media_asset_ids: string | null
}

export interface EbookTranslationRevisionRow {
  id: string
  revision_id: string
  chapter_id: string
  ebook_id: string
  language_id: number
  translations_json: string
}

export interface EbookAudioTrackRow {
  id: string
  ebook_id: string
  chapter_id: string | null
  track_key: string
  label: string | null
  media_asset_id: string | null
  duration_ms: number | null
  status: string
}

export interface EbookBookProgressRow {
  id: string
  ebook_id: string
  chapter_id: string | null
  page_id: string | null
  block_id: string | null
  read_at: string | null
}

export interface EbookChapterProgressRow {
  id: string
  chapter_id: string
  revision_id: string | null
  page_id: string | null
  block_id: string | null
  char_offset: number | null
  block_position: number | null
  completion_pct: number | null
  read_at: string | null
}

export interface EbookAnswerRow {
  id: string
  block_id: string
  item_id: string
  exercise_version: number
  answer_json: string
  is_checked: number
  is_correct: number | null
  client_event_at: string
  deleted_at: string | null
}

export interface ContinueReadingEbookRow {
  ebook_id: string
  title: string
  series_title: string
  level: string | null
  cover_media_id: string | null
  chapter_id: string
  chapter_number: number
  chapter_title: string
  chapter_count: number
  completion_pct: number
  is_finished: number
  read_stamp: string | null
  first_chapter_id: string | null
}

export interface EbookChapterStateRow {
  id: string
  ebook_id: string
  published_revision_id: string | null
  completion_pct: number | null
}

export interface EbookAnswerStatRow {
  chapter_id: string
  block_id: string
  item_id: string
  exercise_version: number
  is_checked: number
  client_event_at: string
  deleted_at: string | null
}

export interface EbookRevisionDocRow {
  id: string
  chapter_id: string
  document_json: string
}

export interface EbookDeviceCoverageRow {
  ebook_id: string
  published_chapters: number
  local_revisions: number
}

export const selectContinueReadingEbooks = defineStatement<[number], ContinueReadingEbookRow>(selectContinueReadingEbooksSql)
export const selectEbookSeries = defineStatement<[], EbookSeriesRow>(selectEbookSeriesSql)
export const selectEbookCatalogue = defineStatement<[], EbookCatalogueRow>(selectEbookCatalogueSql)
export const selectEbookById = defineStatement<[string], EbookDetailRow>(selectEbookByIdSql)
export const selectEbookChapters = defineStatement<[string], EbookChapterRow>(selectEbookChaptersSql)
export const selectEbookTranslationLanguages = defineStatement<[string], EbookTranslationLanguageRow>(selectEbookTranslationLanguagesSql)
export const selectEbookChapterRevision = defineStatement<[string], EbookChapterRevisionRow>(selectEbookChapterRevisionSql)
export const selectEbookTranslationRevisions = defineStatement<[string], EbookTranslationRevisionRow>(selectEbookTranslationRevisionsSql)
export const selectEbookAudioTracks = defineStatement<[string, string], EbookAudioTrackRow>(selectEbookAudioTracksSql)
export const selectEbookPublishedChapterCoverage = defineStatement<[string], { published_chapters: number; local_revisions: number }>(
  selectEbookPublishedChapterCoverageSql,
)
export const selectEbookDeviceCoverage = defineStatement<[], EbookDeviceCoverageRow>(selectEbookDeviceCoverageSql)
export const selectEbookChapterStates = defineStatement<[string | null], EbookChapterStateRow>(selectEbookChapterStatesSql)
export const selectEbookLocalRevisionIds = defineStatement<[string | null], { id: string }>(selectEbookLocalRevisionIdsSql)
export const selectEbookRevisionsForBook = defineStatement<[string | null], EbookRevisionDocRow>(selectEbookRevisionsForBookSql)
export const selectEbookAnswerStats = defineStatement<[string | null], EbookAnswerStatRow>(selectEbookAnswerStatsSql)
export const selectEbookLibraryEntry = defineStatement<[string], { id: string; deleted_at: string | null }>(selectEbookLibraryEntrySql)
export const insertEbookLibraryEntry = defineStatement<[string, string, string, string]>(insertEbookLibraryEntrySql)
export const updateEbookLibraryEntry = defineStatement<[string, string | null, string]>(updateEbookLibraryEntrySql)
export const selectEbookBookProgress = defineStatement<[string], EbookBookProgressRow>(selectEbookBookProgressSql)
export const insertEbookBookProgress = defineStatement<[string, string, string, string | null, string | null, string | null, string, string]>(insertEbookBookProgressSql)
export const updateEbookBookProgress = defineStatement<[string, string | null, string | null, string | null, string, string]>(updateEbookBookProgressSql)
export const selectEbookChapterProgress = defineStatement<[string], EbookChapterProgressRow>(selectEbookChapterProgressSql)
export const insertEbookChapterProgress = defineStatement<[string, string, string, string, string | null, string | null, string | null, number, number, number, string, string]>(insertEbookChapterProgressSql)
export const updateEbookChapterProgress = defineStatement<[string, string | null, string | null, string | null, number, number, number, string, string]>(updateEbookChapterProgressSql)
export const selectEbookChapterAnswers = defineStatement<[string], EbookAnswerRow>(selectEbookChapterAnswersSql)
export const selectEbookAnswerById = defineStatement<[string], { id: string; client_event_at: string | null; deleted_at: string | null }>(
  selectEbookAnswerByIdSql,
)
export const insertEbookAnswer = defineStatement<[string, string, string, string, string, number, string, string, string, number, number | null, string, string]>(insertEbookAnswerSql)
export const insertEbookAnswerTombstone = defineStatement<[string, string, string, string, string, number, string, string, string, string, string]>(insertEbookAnswerTombstoneSql)
export const updateEbookAnswer = defineStatement<[string, string, string, number, number | null, string, string]>(updateEbookAnswerSql)
export const updateEbookBlockAnswersChecked = defineStatement<[string, string, number, string, number | null, string, string]>(updateEbookBlockAnswersCheckedSql)
export const updateEbookBlockAnswersTombstone = defineStatement<[string, string, string, number, SqlValue, string, string]>(
  updateEbookBlockAnswersTombstoneSql,
)
