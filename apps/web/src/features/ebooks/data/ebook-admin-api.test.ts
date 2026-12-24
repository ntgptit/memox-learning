import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import {
  attachAudioTrackMedia,
  isConflictError,
  listAdminEbooksCatalogue,
  loadMediaAssetStatuses,
  publishChapterRevision,
  publishEbook,
  saveChapterDraft,
  setEbookTranslationLanguage,
  upsertAudioTrackSlot,
  upsertEbook,
  upsertEbookChapter,
  upsertEbookSeries,
} from './ebook-admin-api'

function createRpcClient(result: { data?: unknown; error?: unknown } = { data: 'ok-id', error: null }) {
  const rpc = vi.fn().mockResolvedValue(result)
  return { rpc, client: { rpc } as unknown as SupabaseClient }
}

describe('ebook-admin-api RPC wrappers', () => {
  it('calls fc_ebooks_upsert_series with exact SQL parameter names', async () => {
    const { rpc, client } = createRpcClient({ data: 'series-1', error: null })
    const id = await upsertEbookSeries(client, {
      id: null,
      slug: 'korean-general',
      title: 'Tiếng Hàn tổng hợp',
      description: 'Desc',
      languageId: 5,
      coverMediaId: null,
      status: 'draft',
      sortOrder: 1,
    })

    expect(id).toBe('series-1')
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_upsert_series', {
      p_id: null,
      p_slug: 'korean-general',
      p_title: 'Tiếng Hàn tổng hợp',
      p_description: 'Desc',
      p_language_id: 5,
      p_cover_media_id: null,
      p_status: 'draft',
      p_sort_order: 1,
    })
  })

  it('calls fc_ebooks_upsert_book, fc_ebooks_upsert_chapter, and fc_ebooks_set_translation_language', async () => {
    const { rpc, client } = createRpcClient({ data: 'book-1', error: null })
    await upsertEbook(client, {
      id: null,
      seriesId: 'series-1',
      slug: 'book-1',
      title: 'Book 1',
      level: 'A1',
      templateKey: 'korean-general/book-1',
      fidelityTier: 'crafted',
      sourceLanguageId: 5,
      coverMediaId: null,
      accessMode: 'public_authenticated',
      status: 'draft',
    })
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_upsert_book', {
      p_id: null,
      p_series_id: 'series-1',
      p_slug: 'book-1',
      p_title: 'Book 1',
      p_level: 'A1',
      p_template_key: 'korean-general/book-1',
      p_fidelity_tier: 'crafted',
      p_source_language_id: 5,
      p_cover_media_id: null,
      p_access_mode: 'public_authenticated',
      p_status: 'draft',
    })

    await upsertEbookChapter(client, {
      id: null,
      ebookId: 'book-1',
      chapterNumber: 1,
      title: 'Unit 1',
      pageLabelRange: '31-50',
      status: 'draft',
    })
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_upsert_chapter', {
      p_id: null,
      p_ebook_id: 'book-1',
      p_chapter_number: 1,
      p_title: 'Unit 1',
      p_page_label_range: '31-50',
      p_status: 'draft',
    })

    await setEbookTranslationLanguage(client, {
      ebookId: 'book-1',
      languageId: 2,
      status: 'published',
      position: 1,
    })
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_set_translation_language', {
      p_ebook_id: 'book-1',
      p_language_id: 2,
      p_status: 'published',
      p_position: 1,
    })
  })

  it('calls fc_ebooks_save_chapter_draft and fc_ebooks_publish_chapter_revision atomically', async () => {
    const { rpc, client } = createRpcClient({ data: 'rev-2', error: null })
    await saveChapterDraft(client, {
      chapterId: 'ch-1',
      schemaVersion: 1,
      minTemplateVersion: '1.0.0',
      documentJson: { schemaVersion: 1 },
      draftTranslationsJson: { vi: { 'line:1': 'Xin chào' } },
      mediaAssetIds: ['m-1'],
      candidateHash: 'abc123',
    })
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_save_chapter_draft', {
      p_chapter_id: 'ch-1',
      p_schema_version: 1,
      p_min_template_version: '1.0.0',
      p_document_json: { schemaVersion: 1 },
      p_draft_translations_json: { vi: { 'line:1': 'Xin chào' } },
      p_media_asset_ids: ['m-1'],
      p_candidate_hash: 'abc123',
    })

    const revId = await publishChapterRevision(client, {
      chapterId: 'ch-1',
      expectedPublishedRevisionId: 'rev-1',
      candidateHash: 'abc123',
      idempotencyKey: 'idem-1',
      audioTracks: [{ track_key: 'cd1-track-01', label: 'Track 1' }],
    })
    expect(revId).toBe('rev-2')
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_publish_chapter_revision', {
      p_chapter_id: 'ch-1',
      p_expected_published_revision_id: 'rev-1',
      p_candidate_hash: 'abc123',
      p_idempotency_key: 'idem-1',
      p_audio_tracks: [{ track_key: 'cd1-track-01', label: 'Track 1' }],
    })
  })

  it('calls fc_ebooks_upsert_audio_track_slot and fc_ebooks_attach_audio_track_media', async () => {
    const { rpc, client } = createRpcClient({ data: 'book-1:track-01', error: null })
    await upsertAudioTrackSlot(client, {
      ebookId: 'book-1',
      chapterId: 'ch-1',
      trackKey: 'track-01',
      label: 'Track 01',
    })
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_upsert_audio_track_slot', {
      p_ebook_id: 'book-1',
      p_chapter_id: 'ch-1',
      p_track_key: 'track-01',
      p_label: 'Track 01',
    })

    await attachAudioTrackMedia(client, {
      ebookId: 'book-1',
      trackKey: 'track-01',
      mediaAssetId: 'media-1',
      durationMs: 42000,
    })
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_attach_audio_track_media', {
      p_ebook_id: 'book-1',
      p_track_key: 'track-01',
      p_media_asset_id: 'media-1',
      p_duration_ms: 42000,
    })
  })

  it('calls fc_ebooks_publish_book with the book id only and rethrows the refusal', async () => {
    const { rpc, client } = createRpcClient({ data: 'book-1', error: null })
    await publishEbook(client, 'book-1')
    expect(rpc).toHaveBeenCalledWith('fc_ebooks_publish_book', { p_ebook_id: 'book-1' })

    const refusal = { code: '23514', hint: 'ebook_without_published_chapter', message: 'refused' }
    await expect(publishEbook(createRpcClient({ data: null, error: refusal }).client, 'book-1')).rejects.toBe(refusal)
  })

  it('detects SQLSTATE 40001 conflict errors', () => {
    expect(isConflictError({ code: '40001', message: 'draft candidate_hash mismatch' })).toBe(true)
    expect(isConflictError({ code: '23514', message: 'media not published' })).toBe(false)
    expect(isConflictError(new Error('network'))).toBe(false)
  })

  it('maps media asset statuses including missing entries', async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({
        data: [
          { id: 'm-pub', status: 'published' },
          { id: 'm-draft', status: 'draft' },
        ],
        error: null,
      }),
    }
    const client = { from: vi.fn().mockReturnValue(query) } as unknown as SupabaseClient
    const statuses = await loadMediaAssetStatuses(client, ['m-pub', 'm-draft', 'm-missing'])
    expect(statuses).toEqual({
      'm-pub': 'published',
      'm-draft': 'draft',
      'm-missing': 'missing',
    })
  })

  it('loads catalogue series, books, and languages', async () => {
    const tables: Record<string, unknown[]> = {
      ebook_series: [
        {
          id: 's-1',
          slug: 'korean-general',
          title: 'Korean General',
          description: '',
          language_id: 5,
          cover_media_id: null,
          status: 'published',
          sort_order: 1,
          updated_at: '2026-12-10T00:00:00Z',
        },
      ],
      ebooks: [
        {
          id: 'b-1',
          series_id: 's-1',
          slug: 'kg-1',
          title: 'KG 1',
          level: 'A1',
          template_key: 'korean-general/book-1',
          fidelity_tier: 'crafted',
          source_language_id: 5,
          cover_media_id: null,
          access_mode: 'public_authenticated',
          status: 'draft',
          updated_at: '2026-12-10T00:00:00Z',
        },
      ],
      languages: [{ id: 5, code: 'ko', name: 'Korean' }],
    }
    const client = {
      from: (table: string) => {
        const chain = {
          select: () => chain,
          is: () => chain,
          order: () => Promise.resolve({ data: tables[table] ?? [], error: null }),
        }
        return chain
      },
    } as unknown as SupabaseClient

    const catalogue = await listAdminEbooksCatalogue(client)
    expect(catalogue.series).toHaveLength(1)
    expect(catalogue.books).toHaveLength(1)
    expect(catalogue.languages).toEqual([{ id: 5, code: 'ko', name: 'Korean' }])
  })
})
