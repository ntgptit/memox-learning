import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import {
  fetchOnlineEbookChapterBundle,
  fetchOnlineEbookDetail,
  fetchOnlineEbookShelf,
  isNetworkUnavailableError,
} from './ebook-online-api'
import { fetchOnlineContinueEbooks, fetchOnlinePaletteEbooks } from './ebook-online-lookups'

interface RecordedQuery {
  table: string
  filters: Array<{ op: string; column: string; value: unknown }>
}

function createFakeClient(
  responses: Record<string, { data?: unknown; error?: unknown }>,
): { client: SupabaseClient; queries: RecordedQuery[] } {
  const queries: RecordedQuery[] = []
  const client = {
    from: (table: string) => {
      const record: RecordedQuery = { table, filters: [] }
      queries.push(record)
      const response = responses[table] ?? { data: [], error: null }
      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => {
          record.filters.push({ op: 'eq', column, value })
          return builder
        },
        is: (column: string, value: unknown) => {
          record.filters.push({ op: 'is', column, value })
          return builder
        },
        order: () => builder,
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
          Promise.resolve({ data: response.data ?? [], error: response.error ?? null }).then(resolve, reject),
      }
      return builder
    },
  } as unknown as SupabaseClient
  return { client, queries }
}

describe('ebook-online-api', () => {
  it('detects network unavailability errors cleanly', () => {
    expect(isNetworkUnavailableError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkUnavailableError({ message: 'TypeError: Failed to fetch' })).toBe(true)
    expect(isNetworkUnavailableError(new Error('net::ERR_INTERNET_DISCONNECTED'))).toBe(true)
    expect(isNetworkUnavailableError({ message: 'permission denied for table ebooks' })).toBe(false)
  })

  it('fetches shelf with strict learner visibility filters and computes progress', async () => {
    const { client, queries } = createFakeClient({
      ebook_series: {
        data: [
          {
            id: 's-1',
            slug: 'korean-general',
            title: 'Tiếng Hàn tổng hợp',
            description: 'Giáo trình',
            language_id: 5,
            cover_media_id: null,
            sort_order: 1,
          },
        ],
      },
      ebooks: {
        data: [
          {
            id: 'eb-1',
            series_id: 's-1',
            slug: 'book-1',
            title: 'Sơ cấp 1',
            level: 'A1',
            template_key: 'korean-general/book-1',
            fidelity_tier: 'crafted_page',
            source_language_id: 5,
            cover_media_id: 'media-cover',
          },
        ],
      },
      ebook_chapters: {
        data: [
          { id: 'ch-1', ebook_id: 'eb-1' },
          { id: 'ch-2', ebook_id: 'eb-1' },
        ],
      },
      user_ebook_library: {
        data: [{ ebook_id: 'eb-1', deleted_at: null }],
      },
      user_ebook_book_progress: {
        data: [{ ebook_id: 'eb-1', chapter_id: 'ch-1', page_id: 'p1', block_id: 'b1', read_at: '2026-12-12T00:00:00Z', updated_at: '2026-12-12T00:00:00Z' }],
      },
      user_ebook_chapter_progress: {
        data: [{ ebook_id: 'eb-1', chapter_id: 'ch-1', completion_pct: 80, read_at: '2026-12-12T00:00:00Z', updated_at: '2026-12-12T00:00:00Z' }],
      },
    })

    const shelf = await fetchOnlineEbookShelf(client)

    expect(shelf.series).toHaveLength(1)
    expect(shelf.books).toHaveLength(1)
    expect(shelf.books[0]).toMatchObject({
      id: 'eb-1',
      seriesTitle: 'Tiếng Hàn tổng hợp',
      chapterCount: 2,
      inLibrary: true,
      lastChapterId: 'ch-1',
      completionPct: 40,
    })

    const seriesFilters = queries.find((q) => q.table === 'ebook_series')?.filters ?? []
    expect(seriesFilters).toContainEqual({ op: 'eq', column: 'status', value: 'published' })
    expect(seriesFilters).toContainEqual({ op: 'is', column: 'deleted_at', value: null })

    const bookFilters = queries.find((q) => q.table === 'ebooks')?.filters ?? []
    expect(bookFilters).toContainEqual({ op: 'eq', column: 'is_visible', value: true })
    expect(bookFilters).toContainEqual({ op: 'eq', column: 'access_mode', value: 'public_authenticated' })
    expect(bookFilters).toContainEqual({ op: 'is', column: 'deleted_at', value: null })

    const chapterFilters = queries.find((q) => q.table === 'ebook_chapters')?.filters ?? []
    expect(chapterFilters).toContainEqual({ op: 'eq', column: 'is_visible', value: true })
    expect(chapterFilters).toContainEqual({ op: 'is', column: 'deleted_at', value: null })
  })

  it('fetches book detail and returns null when book is missing or invisible', async () => {
    const missing = createFakeClient({ ebooks: { data: [] } })
    expect(await fetchOnlineEbookDetail(missing.client, 'eb-missing')).toBeNull()

    const { client, queries } = createFakeClient({
      ebooks: {
        data: [
          {
            id: 'eb-1',
            series_id: 's-1',
            slug: 'book-1',
            title: 'Sơ cấp 1',
            level: 'A1',
            template_key: 'korean-general/book-1',
            fidelity_tier: 'crafted_page',
            source_language_id: 5,
            cover_media_id: null,
          },
        ],
      },
      ebook_series: {
        data: [{ id: 's-1', title: 'Tiếng Hàn tổng hợp', description: 'Mô tả' }],
      },
      ebook_chapters: {
        data: [
          {
            id: 'ch-1',
            ebook_id: 'eb-1',
            chapter_number: 1,
            title: 'Bài 1',
            page_label_range: '31-50',
            published_revision_id: 'rev-1',
            estimated_size_bytes: 12000,
          },
        ],
      },
      ebook_translation_languages: {
        data: [
          { language_id: 2, position: 1, languages: { code: 'vi', name: 'Vietnamese' } },
          { language_id: 1, position: 2, languages: [{ code: 'en', name: 'English' }] },
        ],
      },
      user_ebook_library: { data: [] },
      user_ebook_book_progress: { data: [] },
      user_ebook_chapter_progress: {
        data: [{ ebook_id: 'eb-1', chapter_id: 'ch-1', completion_pct: 60, read_at: '2026-12-12T00:00:00Z', updated_at: '2026-12-12T00:00:00Z' }],
      },
    })

    const detail = await fetchOnlineEbookDetail(client, 'eb-1')
    expect(detail?.ebook.inLibrary).toBe(false)
    expect(detail?.seriesDescription).toBe('Mô tả')
    expect(detail?.chapters[0]?.completionPct).toBe(60)
    expect(detail?.translationLanguages).toEqual([
      { languageId: 2, code: 'vi', name: 'Vietnamese', position: 1 },
      { languageId: 1, code: 'en', name: 'English', position: 2 },
    ])

    const langFilters = queries.find((q) => q.table === 'ebook_translation_languages')?.filters ?? []
    expect(langFilters).toContainEqual({ op: 'eq', column: 'is_visible', value: true })
  })

  it('fetches chapter bundle, normalizes JSONB/string payloads and media_asset_ids array, preserves tombstones, and returns null when chapter missing', async () => {
    const { client, queries } = createFakeClient({
      ebooks: {
        data: [
          {
            id: 'eb-1',
            series_id: 's-1',
            slug: 'book-1',
            title: 'Sơ cấp 1',
            level: 'A1',
            template_key: 'korean-general/book-1',
            fidelity_tier: 'crafted_page',
            source_language_id: 5,
            cover_media_id: null,
          },
        ],
      },
      ebook_series: { data: [{ id: 's-1', title: 'Series 1' }] },
      ebook_chapters: {
        data: [
          {
            id: 'ch-1',
            ebook_id: 'eb-1',
            chapter_number: 1,
            title: 'Bài 1',
            page_label_range: '31-50',
            published_revision_id: 'rev-1',
            estimated_size_bytes: 5000,
          },
        ],
      },
      ebook_translation_languages: {
        data: [
          { language_id: 2, position: 1, languages: { code: 'vi', name: 'Vietnamese' } },
          { language_id: 1, position: 2, languages: { code: 'en', name: 'English' } },
        ],
      },
      ebook_audio_tracks: {
        data: [
          { id: 't1', ebook_id: 'eb-1', chapter_id: 'ch-1', track_key: 'tr-1', label: 'T1', media_asset_id: 'm-a1', duration_ms: 1000, status: 'published' },
          { id: 't2', ebook_id: 'eb-1', chapter_id: 'ch-other', track_key: 'tr-2', label: 'T2', media_asset_id: null, duration_ms: null, status: 'pending' },
          { id: 't3', ebook_id: 'eb-1', chapter_id: null, track_key: 'tr-shared', label: 'Shared', media_asset_id: null, duration_ms: null, status: 'pending' },
        ],
      },
      ebook_chapter_revisions: {
        data: [
          {
            id: 'rev-1',
            chapter_id: 'ch-1',
            ebook_id: 'eb-1',
            revision_number: 2,
            template_key: 'korean-general/book-1',
            schema_version: 1,
            min_template_version: '1.0.0',
            document_json: { schemaVersion: 1, templateKey: 'korean-general/book-1', direction: 'ltr', pages: [] },
            media_asset_ids: ['media-1', 'media-2'],
          },
        ],
      },
      ebook_chapter_translation_revisions: {
        data: [
          { language_id: 2, translations_json: { 'vocab:v1': 'Hàn Quốc' } },
          { language_id: 1, translations_json: JSON.stringify({ 'vocab:v1': 'Korea' }) },
          { language_id: 99, translations_json: { 'vocab:v1': 'Hidden language' } },
        ],
      },
      user_ebook_library: { data: [] },
      user_ebook_book_progress: { data: [] },
      user_ebook_chapter_progress: {
        data: [
          {
            ebook_id: 'eb-1',
            chapter_id: 'ch-1',
            revision_id: 'rev-1',
            page_id: 'p1',
            block_id: 'b1',
            char_offset: 0,
            block_position: 1,
            completion_pct: 50,
            read_at: '2026-12-12T00:00:00Z',
            updated_at: '2026-12-12T00:00:00Z',
          },
        ],
      },
      user_ebook_answers: {
        data: [
          {
            block_id: 'blk-1',
            item_id: 'item-1',
            exercise_version: 1,
            answer_json: { kind: 'choice', selectedOptionIds: ['opt-1'] },
            is_checked: true,
            client_event_at: '2026-12-12T00:00:00Z',
            deleted_at: null,
          },
          {
            block_id: 'blk-2',
            item_id: 'item-2',
            exercise_version: 1,
            answer_json: { kind: 'choice', selectedOptionIds: ['opt-2'] },
            is_checked: false,
            client_event_at: '2026-12-12T01:00:00Z',
            deleted_at: '2026-12-12T01:00:00Z',
          },
        ],
      },
    })

    const result = await fetchOnlineEbookChapterBundle(client, 'eb-1', 'ch-1')
    expect(result).not.toBeNull()
    expect(result?.bundle.revision?.documentJson).toBe(
      JSON.stringify({ schemaVersion: 1, templateKey: 'korean-general/book-1', direction: 'ltr', pages: [] }),
    )
    expect(result?.bundle.revision?.mediaAssetIdsJson).toBe(JSON.stringify(['media-1', 'media-2']))
    expect(result?.bundle.translationsByLanguageId).toEqual({
      2: { 'vocab:v1': 'Hàn Quốc' },
      1: { 'vocab:v1': 'Korea' },
    })
    expect(result?.bundle.audioTracks.map((track) => track.trackKey)).toEqual(['tr-1', 'tr-shared'])
    expect(result?.answers).toEqual([
      {
        blockId: 'blk-1',
        itemId: 'item-1',
        exerciseVersion: 1,
        answerJson: JSON.stringify({ kind: 'choice', selectedOptionIds: ['opt-1'] }),
        isChecked: true,
        clientEventAt: '2026-12-12T00:00:00Z',
        deletedAt: null,
      },
      {
        blockId: 'blk-2',
        itemId: 'item-2',
        exerciseVersion: 1,
        answerJson: JSON.stringify({ kind: 'choice', selectedOptionIds: ['opt-2'] }),
        isChecked: false,
        clientEventAt: '2026-12-12T01:00:00Z',
        deletedAt: '2026-12-12T01:00:00Z',
      },
    ])

    const answerFilters = queries.find((q) => q.table === 'user_ebook_answers')?.filters ?? []
    expect(answerFilters).not.toContainEqual({ op: 'is', column: 'deleted_at', value: null })

    expect(await fetchOnlineEbookChapterBundle(client, 'eb-1', 'ch-missing')).toBeNull()
  })

  const BOOK = {
    id: 'eb-1',
    series_id: 's-1',
    slug: 'book-1',
    title: 'Sơ cấp 1',
    level: 'Sơ cấp 1',
    template_key: 'korean-general/book-1',
    fidelity_tier: 'crafted_page',
    source_language_id: 5,
    cover_media_id: null,
  }
  const CHAPTERS = [
    { id: 'ch-a', ebook_id: 'eb-1', chapter_number: 1, title: 'Bài 1', page_label_range: null, published_revision_id: 'rev-a', estimated_size_bytes: null },
    { id: 'ch-c', ebook_id: 'eb-1', chapter_number: 3, title: 'Bài 3', page_label_range: null, published_revision_id: 'rev-c', estimated_size_bytes: null },
  ]
  const HIDDEN_RESUME = {
    ebook_series: { data: [{ id: 's-1', slug: 'kg', title: 'Tiếng Hàn tổng hợp', description: null, language_id: 5, cover_media_id: null, sort_order: 1 }] },
    ebooks: { data: [BOOK] },
    ebook_chapters: { data: CHAPTERS },
    user_ebook_book_progress: {
      data: [{ ebook_id: 'eb-1', chapter_id: 'ch-b-hidden', page_id: null, block_id: null, read_at: '2026-12-15T00:00:00.000Z', updated_at: '2026-12-15T00:00:00.000Z' }],
    },
    user_ebook_chapter_progress: {
      data: [
        { ebook_id: 'eb-1', chapter_id: 'ch-a', revision_id: 'rev-a', page_id: null, block_id: null, char_offset: 0, block_position: 2, completion_pct: 100, read_at: '2026-12-12T00:00:00.000Z', updated_at: '2026-12-12T00:00:00.000Z' },
        { ebook_id: 'eb-1', chapter_id: 'ch-c', revision_id: 'rev-c', page_id: null, block_id: null, char_offset: 0, block_position: 2, completion_pct: 99, read_at: '2026-12-13T00:00:00.000Z', updated_at: '2026-12-13T00:00:00.000Z' },
      ],
    },
  }

  it('never hands the shelf or detail a lastChapterId that is hidden from the catalogue', async () => {
    const shelf = await fetchOnlineEbookShelf(createFakeClient(HIDDEN_RESUME).client)
    expect(shelf.books[0]).toMatchObject({ id: 'eb-1', lastChapterId: 'ch-c', lastReadAt: '2026-12-13T00:00:00.000Z', completionPct: 99, downloadedOnDevice: false })
    expect(shelf.chapters).toEqual([
      { id: 'ch-a', ebookId: 'eb-1', publishedRevisionId: 'rev-a', completionPct: 100, exerciseChecked: 0, exerciseTotal: 0 },
      { id: 'ch-c', ebookId: 'eb-1', publishedRevisionId: 'rev-c', completionPct: 99, exerciseChecked: 0, exerciseTotal: 0 },
    ])

    const detail = await fetchOnlineEbookDetail(createFakeClient(HIDDEN_RESUME).client, 'eb-1')
    expect(detail?.ebook).toMatchObject({ lastChapterId: 'ch-c', lastReadAt: '2026-12-13T00:00:00.000Z', completionPct: 99 })
  })

  it('builds Home continue-reading cards online from readable chapters only', async () => {
    const { rows: items, readableChapterIdsByBook } = await fetchOnlineContinueEbooks(createFakeClient(HIDDEN_RESUME).client, 4)
    expect([...(readableChapterIdsByBook.get('eb-1') ?? [])].sort()).toEqual(['ch-a', 'ch-c'])
    expect(items).toEqual([
      expect.objectContaining({ ebookId: 'eb-1', chapterId: 'ch-c', readAt: '2026-12-13T00:00:00.000Z', completionPct: 99, isFinished: false, firstChapterId: 'ch-a', seriesTitle: 'Tiếng Hàn tổng hợp' }),
    ])
  })

  it('returns the whole visible catalogue with the continue-reading cards from one read of each table', async () => {
    const { client, queries } = createFakeClient({
      ...HIDDEN_RESUME,
      ebook_series: {
        data: [
          { id: 's-2', title: 'Luyện thi', sort_order: 2 },
          { id: 's-1', title: 'Tiếng Hàn tổng hợp', sort_order: 1 },
        ],
      },
      ebooks: {
        data: [
          { ...BOOK, id: 'eb-3', series_id: 's-2', title: 'Đề 1', level: null, cover_media_id: 'media-3' },
          { ...BOOK, id: 'eb-2', title: 'Sơ cấp 2', level: 'Sơ cấp 2' },
          BOOK,
        ],
      },
      ebook_chapters: { data: [...CHAPTERS, { ...CHAPTERS[0], id: 'ch-x', ebook_id: 'eb-3' }] },
    })

    const { rows, catalogue } = await fetchOnlineContinueEbooks(client, 4)

    expect(rows.map((row) => row.ebookId)).toEqual(['eb-1'])
    expect(catalogue).toEqual([
      { id: 'eb-1', title: 'Sơ cấp 1', level: 'Sơ cấp 1', seriesTitle: 'Tiếng Hàn tổng hợp', coverMediaId: null, chapterCount: 2 },
      { id: 'eb-2', title: 'Sơ cấp 2', level: 'Sơ cấp 2', seriesTitle: 'Tiếng Hàn tổng hợp', coverMediaId: null, chapterCount: 0 },
      { id: 'eb-3', title: 'Đề 1', level: null, seriesTitle: 'Luyện thi', coverMediaId: 'media-3', chapterCount: 1 },
    ])
    expect(queries.map((query) => query.table).sort()).toEqual([
      'ebook_chapters',
      'ebook_series',
      'ebooks',
      'user_ebook_book_progress',
      'user_ebook_chapter_progress',
    ])
  })

  it('lists visible ebooks for the command palette with series title and chapter count', async () => {
    const { client, queries } = createFakeClient(HIDDEN_RESUME)
    expect(await fetchOnlinePaletteEbooks(client)).toEqual([
      { id: 'eb-1', title: 'Sơ cấp 1', level: 'Sơ cấp 1', seriesTitle: 'Tiếng Hàn tổng hợp', chapterCount: 2 },
    ])
    expect(queries.find((query) => query.table === 'ebooks')?.filters).toEqual(
      expect.arrayContaining([
        { op: 'eq', column: 'is_visible', value: true },
        { op: 'eq', column: 'access_mode', value: 'public_authenticated' },
        { op: 'is', column: 'deleted_at', value: null },
      ]),
    )
  })
})
