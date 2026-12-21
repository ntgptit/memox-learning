import type {
  AdminAudioTrackRow,
  AdminChapterDraftRow,
  AdminChapterRevisionRow,
  AdminEbookAccessMode,
  AdminEbookChapterRow,
  AdminEbookFidelityTier,
  AdminEbookRow,
  AdminEbookSeriesRow,
  AdminEbookStatus,
  AdminEbookTranslationRow,
} from '../domain/ebook-admin-models'

export interface SeriesRecord {
  id: string
  slug: string
  title: string
  description: string | null
  language_id: number
  cover_media_id: string | null
  status: AdminEbookStatus
  sort_order: number
  updated_at: string
}

export interface BookRecord {
  id: string
  series_id: string
  slug: string
  title: string
  level: string | null
  template_key: string
  fidelity_tier: AdminEbookFidelityTier
  source_language_id: number
  cover_media_id: string | null
  access_mode: AdminEbookAccessMode
  status: AdminEbookStatus
  updated_at: string
}

export interface ChapterRecord {
  id: string
  ebook_id: string
  chapter_number: number
  title: string
  page_label_range: string | null
  status: AdminEbookStatus
  published_revision_id: string | null
  updated_at: string
}

export interface TranslationLangRecord {
  ebook_id: string
  language_id: number
  status: AdminEbookStatus
  position: number
}

export interface DraftRecord {
  chapter_id: string
  schema_version: number
  min_template_version: string
  document_json: unknown
  draft_translations_json: Record<string, Record<string, string>> | null
  media_asset_ids: string[] | null
  candidate_hash: string
  updated_at: string
}

export interface RevisionRecord {
  id: string
  chapter_id: string
  revision_number: number
  template_key: string
  schema_version: number
  min_template_version: string
  document_json: unknown
  media_asset_ids: string[] | null
  content_hash: string
  published_at: string
}

export interface TranslationRevisionRecord {
  revision_id: string
  chapter_id: string
  language_id: number
  translations_json: Record<string, string> | null
}

export interface AudioTrackRecord {
  id: string
  ebook_id: string
  chapter_id: string | null
  track_key: string
  label: string | null
  media_asset_id: string | null
  duration_ms: number | null
  status: 'pending' | 'published'
  updated_at: string
}

export interface LanguageRecord {
  id: number
  code?: string | null
  name: string
}

export function mapSeries(row: SeriesRecord): AdminEbookSeriesRow {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description ?? '',
    languageId: Number(row.language_id),
    coverMediaId: row.cover_media_id,
    status: row.status,
    sortOrder: Number(row.sort_order),
    updatedAt: row.updated_at,
  }
}

export function mapBook(row: BookRecord): AdminEbookRow {
  return {
    id: row.id,
    seriesId: row.series_id,
    slug: row.slug,
    title: row.title,
    level: row.level ?? '',
    templateKey: row.template_key,
    fidelityTier: row.fidelity_tier,
    sourceLanguageId: Number(row.source_language_id),
    coverMediaId: row.cover_media_id,
    accessMode: row.access_mode,
    status: row.status,
    updatedAt: row.updated_at,
  }
}

export function mapChapter(row: ChapterRecord, revNumberById: ReadonlyMap<string, number>): AdminEbookChapterRow {
  return {
    id: row.id,
    ebookId: row.ebook_id,
    chapterNumber: Number(row.chapter_number),
    title: row.title,
    pageLabelRange: row.page_label_range ?? '',
    status: row.status,
    publishedRevisionId: row.published_revision_id,
    publishedRevisionNumber:
      row.published_revision_id === null ? null : (revNumberById.get(row.published_revision_id) ?? null),
    updatedAt: row.updated_at,
  }
}

export function mapTranslation(row: TranslationLangRecord): AdminEbookTranslationRow {
  return {
    ebookId: row.ebook_id,
    languageId: Number(row.language_id),
    status: row.status,
    position: Number(row.position),
  }
}

export function mapDraft(row: DraftRecord): AdminChapterDraftRow {
  return {
    chapterId: row.chapter_id,
    schemaVersion: Number(row.schema_version),
    minTemplateVersion: row.min_template_version,
    documentJson: row.document_json,
    draftTranslationsJson: row.draft_translations_json ?? {},
    mediaAssetIds: row.media_asset_ids ?? [],
    candidateHash: row.candidate_hash,
    updatedAt: row.updated_at,
  }
}

export function mapRevision(row: RevisionRecord): AdminChapterRevisionRow {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    revisionNumber: Number(row.revision_number),
    templateKey: row.template_key,
    schemaVersion: Number(row.schema_version),
    minTemplateVersion: row.min_template_version,
    documentJson: row.document_json,
    mediaAssetIds: row.media_asset_ids ?? [],
    contentHash: row.content_hash,
    publishedAt: row.published_at,
  }
}

export function mapAudioTrack(row: AudioTrackRecord): AdminAudioTrackRow {
  return {
    id: row.id,
    ebookId: row.ebook_id,
    chapterId: row.chapter_id,
    trackKey: row.track_key,
    label: row.label ?? '',
    mediaAssetId: row.media_asset_id,
    durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
    status: row.status,
    updatedAt: row.updated_at,
  }
}
