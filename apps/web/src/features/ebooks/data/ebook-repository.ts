import { queryAll, queryOptional } from '@/infrastructure/powersync/sql-statement'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import type {
  EbookAudioTrack,
  EbookChapterBundle,
  EbookChapterProgress,
  EbookChapterState,
  EbookDetailData,
  EbookSeriesSummary,
  EbookSummary,
} from '../domain/ebook-models'
import { sumBookExerciseStats } from '../domain/ebook-exercise-progress'
import type { StoredEbookAnswerRow } from '../domain/ebook-progress'

import { indexRevisionDocument } from './ebook-exercise-index-cache'
import { readLocalExerciseStats } from './ebook-exercise-stats-io'
import {
  mapLocalChapter,
  mapLocalChapterProgress,
  mapLocalStoredAnswer,
  mapLocalSummary,
} from './ebook-local-mappers'
import {
  selectEbookAudioTracks,
  selectEbookBookProgress,
  selectEbookById,
  selectEbookCatalogue,
  selectEbookChapterAnswers,
  selectEbookChapterProgress,
  selectEbookChapterRevision,
  selectEbookChapterStates,
  selectEbookChapters,
  selectEbookDeviceCoverage,
  selectEbookLibraryEntry,
  selectEbookLocalRevisionIds,
  selectEbookPublishedChapterCoverage,
  selectEbookSeries,
  selectEbookTranslationLanguages,
  selectEbookTranslationRevisions,
} from './statements'

export {
  addEbookToLibrary,
  markEbookBlockChecked,
  removeEbookFromLibrary,
  saveEbookAnswer,
  saveEbookReadingAnchor,
  tombstoneEbookBlockAnswers,
  type CheckedItemGrade,
  type MarkEbookBlockCheckedParams,
  type SaveEbookAnswerParams,
  type SaveReadingAnchorParams,
  type TombstoneAnswerSeed,
} from './ebook-writes'

type Reader = Pick<SqlExecutor, 'getAll' | 'getOptional'>

export const EBOOK_CATALOGUE_TABLES = [
  'ebook_series',
  'ebooks',
  'ebook_chapters',
  'ebook_translation_languages',
  'languages',
  'user_ebook_library',
  'user_ebook_book_progress',
  'user_ebook_chapter_progress',
  'user_ebook_answers',
  'ebook_chapter_revisions',
] as const

export const EBOOK_CONTENT_TABLES = [
  'ebooks',
  'ebook_chapters',
  'ebook_translation_languages',
  'languages',
  'ebook_chapter_revisions',
  'ebook_chapter_translation_revisions',
  'ebook_audio_tracks',
] as const

export const EBOOK_READER_OVERLAY_TABLES = ['user_ebook_library', 'user_ebook_answers'] as const

export const EBOOK_READER_TABLES = [
  ...EBOOK_CONTENT_TABLES,
  ...EBOOK_READER_OVERLAY_TABLES,
  'user_ebook_chapter_progress',
] as const

export function isDeviceCoverageComplete(coverage: { published_chapters: number; local_revisions: number }): boolean {
  const published = Number(coverage.published_chapters)
  return published > 0 && Number(coverage.local_revisions) >= published
}

function parseTranslationMap(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed !== 'object' || parsed === null) return {}
    const out: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string') out[key] = value
    }
    return out
  } catch {
    return {}
  }
}

export interface EbookShelfData {
  series: EbookSeriesSummary[]
  books: EbookSummary[]
  chapters: EbookChapterState[]
}

export interface LocalEbookShelfData extends EbookShelfData {
  localRevisionIds: ReadonlySet<string>
}

async function readEbookChapterStates(database: Reader, ebookId: string | null): Promise<EbookChapterState[]> {
  const rows = await queryAll(database, selectEbookChapterStates, [ebookId])
  return rows.map((row) => ({
    id: row.id,
    ebookId: row.ebook_id,
    publishedRevisionId: row.published_revision_id,
    completionPct: Number(row.completion_pct ?? 0),
  }))
}

export async function readEbookLocalRevisionIds(database: Reader, ebookId: string | null): Promise<ReadonlySet<string>> {
  const rows = await queryAll(database, selectEbookLocalRevisionIds, [ebookId])
  return new Set(rows.map((row) => row.id))
}

export async function readEbookShelf(database: Reader): Promise<LocalEbookShelfData> {
  const [seriesRows, bookRows, coverageRows, rawChapters, localRevisionIds] = await Promise.all([
    queryAll(database, selectEbookSeries, []),
    queryAll(database, selectEbookCatalogue, []),
    queryAll(database, selectEbookDeviceCoverage, []),
    readEbookChapterStates(database, null),
    readEbookLocalRevisionIds(database, null),
  ])
  const statsByChapter = await readLocalExerciseStats(database, null, rawChapters)
  const chapters = rawChapters.map((ch) => ({
    ...ch,
    ...(statsByChapter.get(ch.id) ?? { exerciseChecked: 0, exerciseTotal: 0 }),
  }))
  const downloadedIds = new Set(coverageRows.filter(isDeviceCoverageComplete).map((row) => row.ebook_id))
  return {
    chapters,
    localRevisionIds,
    series: seriesRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      languageId: Number(row.language_id),
      coverMediaId: row.cover_media_id,
      sortOrder: Number(row.sort_order),
    })),
    books: bookRows.map((row) =>
      mapLocalSummary(
        row,
        downloadedIds.has(row.id),
        sumBookExerciseStats(chapters.filter((ch) => ch.ebookId === row.id)),
      ),
    ),
  }
}

export async function readEbookDetail(database: Reader, ebookId: string): Promise<EbookDetailData | null> {
  const [bookRow, chapterRows, languageRows, progressRow, downloadedOnDevice] = await Promise.all([
    queryOptional(database, selectEbookById, [ebookId]),
    queryAll(database, selectEbookChapters, [ebookId]),
    queryAll(database, selectEbookTranslationLanguages, [ebookId]),
    queryOptional(database, selectEbookBookProgress, [ebookId]),
    isEbookDownloadedOnDevice(database, ebookId),
  ])
  if (bookRow === null) return null
  const statsByChapter = await readLocalExerciseStats(
    database,
    ebookId,
    chapterRows.map((row) => ({ id: row.id, publishedRevisionId: row.published_revision_id })),
  )
  const chapters = chapterRows.map((row) => mapLocalChapter(row, statsByChapter.get(row.id)))
  return {
    ebook: mapLocalSummary(bookRow, downloadedOnDevice, sumBookExerciseStats(chapters)),
    seriesDescription: bookRow.series_description,
    chapters,
    translationLanguages: languageRows.map((row) => ({
      languageId: Number(row.language_id),
      code: row.code,
      name: row.name,
      position: Number(row.position),
    })),
    bookProgress:
      progressRow === null
        ? null
        : {
            ebookId: progressRow.ebook_id,
            chapterId: progressRow.chapter_id,
            pageId: progressRow.page_id,
            blockId: progressRow.block_id,
            readAt: progressRow.read_at,
          },
  }
}

export async function readEbookChapterBundle(
  database: Reader,
  ebookId: string,
  chapterId: string,
): Promise<{ bundle: EbookChapterBundle; answers: StoredEbookAnswerRow[] } | null> {
  const [bookRow, chapterRows, languageRows, audioRows, chapterProgressRow, answerRows, downloadedOnDevice] = await Promise.all([
    queryOptional(database, selectEbookById, [ebookId]),
    queryAll(database, selectEbookChapters, [ebookId]),
    queryAll(database, selectEbookTranslationLanguages, [ebookId]),
    queryAll(database, selectEbookAudioTracks, [ebookId, chapterId]),
    queryOptional(database, selectEbookChapterProgress, [chapterId]),
    queryAll(database, selectEbookChapterAnswers, [chapterId]),
    isEbookDownloadedOnDevice(database, ebookId),
  ])
  if (bookRow === null) return null
  const chapters = chapterRows.map((row) => mapLocalChapter(row))
  const chapter = chapters.find((item) => item.id === chapterId)
  if (chapter === undefined) return null

  const revisionRow =
    chapter.publishedRevisionId === null
      ? null
      : await queryOptional(database, selectEbookChapterRevision, [chapter.publishedRevisionId])
  if (revisionRow !== null) indexRevisionDocument(revisionRow.id, revisionRow.document_json)
  const translationRows =
    revisionRow === null ? [] : await queryAll(database, selectEbookTranslationRevisions, [revisionRow.id])
  const translationsByLanguageId: Record<number, Record<string, string>> = {}
  for (const row of translationRows) {
    translationsByLanguageId[Number(row.language_id)] = parseTranslationMap(row.translations_json)
  }

  const audioTracks: EbookAudioTrack[] = audioRows.map((row) => ({
    id: row.id,
    ebookId: row.ebook_id,
    chapterId: row.chapter_id,
    trackKey: row.track_key,
    label: row.label,
    mediaAssetId: row.media_asset_id,
    durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
    status: row.status,
  }))

  return {
    bundle: {
      ebook: mapLocalSummary(bookRow, downloadedOnDevice),
      chapters,
      chapter,
      revision:
        revisionRow === null
          ? null
          : {
              id: revisionRow.id,
              chapterId: revisionRow.chapter_id,
              ebookId: revisionRow.ebook_id,
              revisionNumber: Number(revisionRow.revision_number),
              templateKey: revisionRow.template_key,
              schemaVersion: Number(revisionRow.schema_version),
              minTemplateVersion: revisionRow.min_template_version,
              documentJson: revisionRow.document_json,
              mediaAssetIdsJson: revisionRow.media_asset_ids,
            },
      translationLanguages: languageRows.map((row) => ({
        languageId: Number(row.language_id),
        code: row.code,
        name: row.name,
        position: Number(row.position),
      })),
      translationsByLanguageId,
      audioTracks,
      chapterProgress: chapterProgressRow === null ? null : mapLocalChapterProgress(chapterProgressRow),
    },
    answers: answerRows.map(mapLocalStoredAnswer),
  }
}

export async function isEbookDownloadedOnDevice(database: Reader, ebookId: string): Promise<boolean> {
  const row = await queryOptional(database, selectEbookPublishedChapterCoverage, [ebookId])
  if (row === null) return false
  return isDeviceCoverageComplete(row)
}

export async function readEbookLocalLibraryState(database: Reader, ebookId: string): Promise<boolean | null> {
  const row = await queryOptional(database, selectEbookLibraryEntry, [ebookId])
  if (row === null) return null
  return row.deleted_at === null
}

export interface LocalEbookChapterOverlay {
  inLibrary: boolean | null
  chapterProgress: EbookChapterProgress | null
  answers: StoredEbookAnswerRow[]
}

export async function readEbookChapterLocalOverlay(
  database: Reader,
  ebookId: string,
  chapterId: string,
): Promise<LocalEbookChapterOverlay> {
  const [libraryRow, progressRow, answerRows] = await Promise.all([
    queryOptional(database, selectEbookLibraryEntry, [ebookId]),
    queryOptional(database, selectEbookChapterProgress, [chapterId]),
    queryAll(database, selectEbookChapterAnswers, [chapterId]),
  ])
  return {
    inLibrary: libraryRow === null ? null : libraryRow.deleted_at === null,
    chapterProgress: progressRow === null ? null : mapLocalChapterProgress(progressRow),
    answers: answerRows.map(mapLocalStoredAnswer),
  }
}
