import { parseTitleTranslations } from '../domain/chapter-title'
import type { ChapterExerciseStats } from '../domain/ebook-exercise-progress'
import type {
  EbookAudioTrack,
  EbookChapterProgress,
  EbookChapterRevision,
  EbookChapterSummary,
  EbookSeriesSummary,
  EbookSummary,
  EbookTranslationLanguage,
} from '../domain/ebook-models'
import { parseTimestampMs } from '../domain/ebook-merge'
import type { StoredEbookAnswerRow } from '../domain/ebook-progress'
import { pickResumeEvent, type ResumeEvent } from '../domain/ebook-resume'

export interface OnlineSeriesRow {
  id: string
  slug: string
  title: string
  description: string | null
  language_id: number
  cover_media_id: string | null
  sort_order: number
}

export interface OnlineBookRow {
  id: string
  series_id: string
  slug: string
  title: string
  level: string | null
  template_key: string
  fidelity_tier: string
  source_language_id: number
  cover_media_id: string | null
}

export interface OnlineChapterRow {
  id: string
  ebook_id: string
  chapter_number: number
  title: string
  title_translations?: unknown
  page_label_range: string | null
  published_revision_id: string | null
  estimated_size_bytes: number | null
}

export interface OnlineTranslationLangRow {
  language_id: number
  position: number
  languages: { code: string; name: string } | Array<{ code: string; name: string }> | null
}

export interface OnlineRevisionRow {
  id: string
  chapter_id: string
  ebook_id: string
  revision_number: number
  template_key: string
  schema_version: number
  min_template_version: string | null
  document_json: unknown
  media_asset_ids: string[] | string | null
}

export interface OnlineTranslationRevisionRow {
  language_id: number
  translations_json: unknown
}

export interface OnlineAudioTrackRow {
  id: string
  ebook_id: string
  chapter_id: string | null
  track_key: string
  label: string | null
  media_asset_id: string | null
  duration_ms: number | null
  status: string
}

export interface OnlineLibraryRow {
  ebook_id: string
  deleted_at: string | null
}

export interface OnlineBookProgressRow {
  ebook_id: string
  chapter_id: string | null
  page_id: string | null
  block_id: string | null
  read_at: string | null
  updated_at: string | null
}

export interface OnlineChapterProgressRow {
  ebook_id: string
  chapter_id: string
  revision_id: string | null
  page_id: string | null
  block_id: string | null
  char_offset: number | null
  block_position: number | null
  completion_pct: number | null
  read_at: string | null
  updated_at: string | null
}

export interface OnlineAnswerRow {
  block_id: string
  item_id: string
  exercise_version: number
  answer_json: unknown
  is_checked: boolean | number
  client_event_at: string
  deleted_at: string | null
}

export function normalizeJsonString(raw: unknown): string {
  if (typeof raw === 'string') return raw
  return JSON.stringify(raw)
}

export function normalizeTranslationMap(raw: unknown): Record<string, string> {
  let source: unknown = raw
  if (typeof raw === 'string') {
    try {
      source = JSON.parse(raw) as unknown
    } catch {
      return {}
    }
  }
  if (typeof source !== 'object' || source === null || Array.isArray(source)) return {}
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string') out[key] = value
  }
  return out
}

export function normalizeMediaAssetIds(raw: string[] | string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'string') return raw
  return JSON.stringify(raw)
}

export function mapSeriesSummary(row: OnlineSeriesRow): EbookSeriesSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    languageId: Number(row.language_id),
    coverMediaId: row.cover_media_id,
    sortOrder: Number(row.sort_order),
  }
}

export function mapTranslationLanguage(row: OnlineTranslationLangRow): EbookTranslationLanguage {
  const joined = Array.isArray(row.languages) ? (row.languages[0] ?? null) : row.languages
  return {
    languageId: Number(row.language_id),
    code: joined?.code ?? '',
    name: joined?.name ?? '',
    position: Number(row.position),
  }
}

export function mapChapterSummary(
  row: OnlineChapterRow,
  progressByChapterId: ReadonlyMap<string, OnlineChapterProgressRow>,
  stats?: ChapterExerciseStats,
): EbookChapterSummary {
  const progress = progressByChapterId.get(row.id)
  return {
    id: row.id,
    ebookId: row.ebook_id,
    chapterNumber: Number(row.chapter_number),
    title: row.title,
    titleTranslations: parseTitleTranslations(row.title_translations),
    pageLabelRange: row.page_label_range,
    publishedRevisionId: row.published_revision_id,
    estimatedSizeBytes: row.estimated_size_bytes === null ? null : Number(row.estimated_size_bytes),
    completionPct: Number(progress?.completion_pct ?? 0),
    exerciseChecked: stats?.exerciseChecked ?? 0,
    exerciseTotal: stats?.exerciseTotal ?? 0,
    lastReadAt: progress?.read_at ?? null,
  }
}

export function latestByUpdatedAt<T extends { updated_at: string | null; read_at: string | null }>(
  rows: readonly T[],
): T | null {
  let chosen: T | null = null
  for (const row of rows) {
    if (chosen === null) {
      chosen = row
      continue
    }
    const nextStamp = parseTimestampMs(row.updated_at ?? row.read_at)
    const prevStamp = parseTimestampMs(chosen.updated_at ?? chosen.read_at)
    if (nextStamp > prevStamp) chosen = row
  }
  return chosen
}

export function indexChapterProgress(rows: readonly OnlineChapterProgressRow[]): Map<string, OnlineChapterProgressRow> {
  const map = new Map<string, OnlineChapterProgressRow>()
  for (const row of rows) {
    const prev = map.get(row.chapter_id)
    if (prev === undefined || parseTimestampMs(row.updated_at) > parseTimestampMs(prev.updated_at)) {
      map.set(row.chapter_id, row)
    }
  }
  return map
}

export function resolveOnlineResumeEvent(
  bookProgress: readonly Pick<OnlineBookProgressRow, 'chapter_id' | 'read_at' | 'updated_at'>[],
  chapterProgress: readonly Pick<OnlineChapterProgressRow, 'chapter_id' | 'read_at' | 'updated_at'>[],
  readableChapterIds: ReadonlySet<string>,
): ResumeEvent | null {
  return pickResumeEvent(
    [
      ...bookProgress.map((row) => ({ chapterId: row.chapter_id, readAt: row.read_at, updatedAt: row.updated_at, source: 'book' as const })),
      ...chapterProgress.map((row) => ({ chapterId: row.chapter_id, readAt: row.read_at, updatedAt: row.updated_at, source: 'chapter' as const })),
    ],
    readableChapterIds,
  )
}

export function buildBookSummary(
  row: OnlineBookRow,
  seriesTitle: string,
  chapterCount: number,
  inLibrary: boolean,
  completionPct: number,
  resume: ResumeEvent | null,
  stats?: ChapterExerciseStats,
): EbookSummary {
  return {
    id: row.id,
    seriesId: row.series_id,
    seriesTitle,
    slug: row.slug,
    title: row.title,
    level: row.level,
    templateKey: row.template_key,
    fidelityTier: row.fidelity_tier,
    sourceLanguageId: Number(row.source_language_id),
    coverMediaId: row.cover_media_id,
    chapterCount,
    inLibrary,
    downloadedOnDevice: false,
    lastChapterId: resume?.chapterId ?? null,
    lastReadAt: resume?.readAt ?? null,
    completionPct,
    exerciseChecked: stats?.exerciseChecked ?? 0,
    exerciseTotal: stats?.exerciseTotal ?? 0,
  }
}

export function mapOnlineRevision(row: OnlineRevisionRow): EbookChapterRevision {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    ebookId: row.ebook_id,
    revisionNumber: Number(row.revision_number),
    templateKey: row.template_key,
    schemaVersion: Number(row.schema_version),
    minTemplateVersion: row.min_template_version,
    documentJson: normalizeJsonString(row.document_json),
    mediaAssetIdsJson: normalizeMediaAssetIds(row.media_asset_ids),
  }
}

export function mapOnlineAudioTrack(row: OnlineAudioTrackRow): EbookAudioTrack {
  return {
    id: row.id,
    ebookId: row.ebook_id,
    chapterId: row.chapter_id,
    trackKey: row.track_key,
    label: row.label,
    mediaAssetId: row.media_asset_id,
    durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
    status: row.status,
  }
}

export function mapOnlineChapterProgress(row: OnlineChapterProgressRow): EbookChapterProgress {
  return {
    chapterId: row.chapter_id,
    revisionId: row.revision_id,
    pageId: row.page_id,
    blockId: row.block_id,
    charOffset: Number(row.char_offset ?? 0),
    blockPosition: row.block_position === null ? null : Number(row.block_position),
    completionPct: Number(row.completion_pct ?? 0),
    readAt: row.read_at,
  }
}

export function mapOnlineAnswer(row: OnlineAnswerRow): StoredEbookAnswerRow {
  return {
    blockId: row.block_id,
    itemId: row.item_id,
    exerciseVersion: Number(row.exercise_version),
    answerJson: normalizeJsonString(row.answer_json),
    isChecked: Boolean(row.is_checked),
    clientEventAt: row.client_event_at,
    deletedAt: row.deleted_at,
  }
}
