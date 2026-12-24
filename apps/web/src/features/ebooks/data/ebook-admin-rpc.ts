import type { SupabaseClient } from '@supabase/supabase-js'

import type { AudioTrackSlotDraft } from '../domain/chapter-audio-slots'
import type {
  AdminEbookAccessMode,
  AdminEbookFidelityTier,
  AdminEbookStatus,
} from '../domain/ebook-admin-models'

export interface UpsertSeriesInput {
  id: string | null
  slug: string
  title: string
  description: string
  languageId: number
  coverMediaId: string | null
  status: AdminEbookStatus
  sortOrder: number
}

export async function upsertEbookSeries(client: SupabaseClient, input: UpsertSeriesInput): Promise<string> {
  const { data, error } = await client.rpc('fc_ebooks_upsert_series', {
    p_id: input.id,
    p_slug: input.slug,
    p_title: input.title,
    p_description: input.description,
    p_language_id: input.languageId,
    p_cover_media_id: input.coverMediaId,
    p_status: input.status,
    p_sort_order: input.sortOrder,
  })
  if (error) throw error
  return String(data)
}

export interface UpsertBookInput {
  id: string | null
  seriesId: string
  slug: string
  title: string
  level: string
  templateKey: string
  fidelityTier: AdminEbookFidelityTier
  sourceLanguageId: number
  coverMediaId: string | null
  accessMode: AdminEbookAccessMode
  status: AdminEbookStatus
}

export async function upsertEbook(client: SupabaseClient, input: UpsertBookInput): Promise<string> {
  const { data, error } = await client.rpc('fc_ebooks_upsert_book', {
    p_id: input.id,
    p_series_id: input.seriesId,
    p_slug: input.slug,
    p_title: input.title,
    p_level: input.level,
    p_template_key: input.templateKey,
    p_fidelity_tier: input.fidelityTier,
    p_source_language_id: input.sourceLanguageId,
    p_cover_media_id: input.coverMediaId,
    p_access_mode: input.accessMode,
    p_status: input.status,
  })
  if (error) throw error
  return String(data)
}

export async function publishEbook(client: SupabaseClient, ebookId: string): Promise<void> {
  const { error } = await client.rpc('fc_ebooks_publish_book', { p_ebook_id: ebookId })
  if (error) throw error
}

export interface UpsertChapterInput {
  id: string | null
  ebookId: string
  chapterNumber: number
  title: string
  pageLabelRange: string
  status: AdminEbookStatus
}

export async function upsertEbookChapter(client: SupabaseClient, input: UpsertChapterInput): Promise<string> {
  const { data, error } = await client.rpc('fc_ebooks_upsert_chapter', {
    p_id: input.id,
    p_ebook_id: input.ebookId,
    p_chapter_number: input.chapterNumber,
    p_title: input.title,
    p_page_label_range: input.pageLabelRange,
    p_status: input.status,
  })
  if (error) throw error
  return String(data)
}

export async function setEbookTranslationLanguage(
  client: SupabaseClient,
  input: { ebookId: string; languageId: number; status: AdminEbookStatus; position: number },
): Promise<void> {
  const { error } = await client.rpc('fc_ebooks_set_translation_language', {
    p_ebook_id: input.ebookId,
    p_language_id: input.languageId,
    p_status: input.status,
    p_position: input.position,
  })
  if (error) throw error
}

export async function saveChapterDraft(
  client: SupabaseClient,
  input: {
    chapterId: string
    schemaVersion: number
    minTemplateVersion: string
    documentJson: unknown
    draftTranslationsJson: Record<string, Record<string, string>>
    mediaAssetIds: string[]
    candidateHash: string
  },
): Promise<void> {
  const { error } = await client.rpc('fc_ebooks_save_chapter_draft', {
    p_chapter_id: input.chapterId,
    p_schema_version: input.schemaVersion,
    p_min_template_version: input.minTemplateVersion,
    p_document_json: input.documentJson,
    p_draft_translations_json: input.draftTranslationsJson,
    p_media_asset_ids: input.mediaAssetIds,
    p_candidate_hash: input.candidateHash,
  })
  if (error) throw error
}

export async function publishChapterRevision(
  client: SupabaseClient,
  input: {
    chapterId: string
    expectedPublishedRevisionId: string | null
    candidateHash: string
    idempotencyKey: string
    audioTracks: readonly AudioTrackSlotDraft[]
  },
): Promise<string> {
  const { data, error } = await client.rpc('fc_ebooks_publish_chapter_revision', {
    p_chapter_id: input.chapterId,
    p_expected_published_revision_id: input.expectedPublishedRevisionId,
    p_candidate_hash: input.candidateHash,
    p_idempotency_key: input.idempotencyKey,
    p_audio_tracks: [...input.audioTracks],
  })
  if (error) throw error
  return String(data)
}

export async function upsertAudioTrackSlot(
  client: SupabaseClient,
  input: { ebookId: string; chapterId: string | null; trackKey: string; label: string },
): Promise<string> {
  const { data, error } = await client.rpc('fc_ebooks_upsert_audio_track_slot', {
    p_ebook_id: input.ebookId,
    p_chapter_id: input.chapterId,
    p_track_key: input.trackKey,
    p_label: input.label,
  })
  if (error) throw error
  return String(data)
}

export async function attachAudioTrackMedia(
  client: SupabaseClient,
  input: { ebookId: string; trackKey: string; mediaAssetId: string | null; durationMs: number | null },
): Promise<string> {
  const { data, error } = await client.rpc('fc_ebooks_attach_audio_track_media', {
    p_ebook_id: input.ebookId,
    p_track_key: input.trackKey,
    p_media_asset_id: input.mediaAssetId,
    p_duration_ms: input.durationMs,
  })
  if (error) throw error
  return String(data)
}

export function isConflictError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  return 'code' in error && (error as { code?: unknown }).code === '40001'
}
