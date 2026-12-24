import { loadVolumeDefinition } from '@memox/ebook-templates/registry'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetToasts } from '@/shared/hooks/use-toast'

import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { EbookReaderScreen } from './ebook-reader-screen'

type WatchableDb = SqliteTestDatabase & {
  onChangeWithCallback: (handler: { onChange: () => void | Promise<void> }) => () => void
}

let testDb: WatchableDb | null = null
let testSupabaseClient: SupabaseClient | null = null
const streamFetch = vi.fn(() => Promise.resolve())

vi.mock('@/infrastructure/powersync/use-local-database', () => ({
  useLocalDatabase: () => testDb,
}))

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () => testSupabaseClient,
}))

vi.mock('@/infrastructure/powersync/sync-streams', () => ({
  useSyncStreams: () => ({
    fetch: streamFetch,
    evict: vi.fn(() => Promise.resolve()),
  }),
}))

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    state: { status: 'signedIn', session: { user: { id: 'user-1' } } },
  }),
}))

const SIMPLE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '32',
      pageKind: 'vocab-page',
      blocks: [
        { blockId: 'b1', kind: 'section-heading', payload: { title: 'Chào hỏi', level: 1 } },
        {
          blockId: 'blk-ox',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: 'Chọn đáp án đúng',
            items: [
              {
                itemId: 'q1',
                prompt: 'Câu 1',
                options: [
                  { optionId: 'opt-o', label: 'Đúng (O)' },
                  { optionId: 'opt-x', label: 'Sai (X)' },
                ],
                correctOptionIds: ['opt-o'],
              },
            ],
          },
        },
      ],
    },
  ],
}

function createDb({ downloaded }: { downloaded: boolean }): WatchableDb {
  const db = new SqliteTestDatabase(localSchemaSql())
  const listeners = new Set<() => void | Promise<void>>()
  if (downloaded) {
    db.raw.exec(`
      INSERT INTO languages (id, code, name, native_name, text_direction) VALUES
        ('2', 'vi', 'Vietnamese', 'Tiếng Việt', 'ltr');
      INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at) VALUES
        ('s1', 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình', 5, 1, '2026-12-10T00:00:00.000Z');
      INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES
        ('eb-1', 's1', 'book-1', 'Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_translation_languages (id, ebook_id, language_id, position, updated_at) VALUES
        ('eb-1:2', 'eb-1', 2, 1, '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-1', 'eb-1', 1, 'Bài 1: Đã tải', '31–50', 'rev-1', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_library (id, user_id, ebook_id, added_at, deleted_at, created_at, updated_at) VALUES
        ('user-1:eb-1', 'user-1', 'eb-1', '2026-12-10T00:00:00.000Z', NULL, '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    `)
    db.raw
      .prepare(
        `INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, media_asset_ids, content_hash, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('rev-1', 'ch-1', 'eb-1', 1, 'korean-general/book-1', 1, JSON.stringify(SIMPLE_DOC), '[]', 'h1', '2026-12-10T00:00:00.000Z')
  }
  const origWrite = db.writeTransaction.bind(db)
  db.writeTransaction = async (fn) => {
    const result = await origWrite(fn)
    for (const listener of listeners) void listener()
    return result
  }
  return Object.assign(db, {
    onChangeWithCallback: (handler: { onChange: () => void | Promise<void> }) => {
      listeners.add(handler.onChange)
      return () => {
        listeners.delete(handler.onChange)
      }
    },
  })
}

function createOnlineReaderClient(error?: unknown) {
  const responses: Record<string, { data?: unknown; error?: unknown }> = {
    ebooks: {
      data: [
        {
          id: 'eb-1',
          series_id: 's1',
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
    ebook_series: { data: [{ id: 's1', title: 'Series 1' }] },
    ebook_chapters: {
      data: [
        {
          id: 'ch-1',
          ebook_id: 'eb-1',
          chapter_number: 1,
          title: 'Bài 1: Đọc trực tuyến',
          page_label_range: '31–50',
          published_revision_id: 'rev-1',
          estimated_size_bytes: 2048,
        },
      ],
    },
    ebook_translation_languages: {
      data: [{ language_id: 2, position: 1, languages: { code: 'vi', name: 'Vietnamese' } }],
    },
    ebook_audio_tracks: { data: [] },
    ebook_chapter_revisions: {
      data: [
        {
          id: 'rev-1',
          chapter_id: 'ch-1',
          ebook_id: 'eb-1',
          revision_number: 1,
          template_key: 'korean-general/book-1',
          schema_version: 1,
          min_template_version: '1.0.0',
          document_json: SIMPLE_DOC,
          media_asset_ids: [],
        },
      ],
    },
    ebook_chapter_translation_revisions: { data: [] },
    user_ebook_library: { data: [] },
    user_ebook_book_progress: { data: [] },
    user_ebook_chapter_progress: { data: [] },
    user_ebook_answers: { data: [] },
  }
  const from = vi.fn((table: string) => {
    const builder = {
      select: () => builder,
      eq: () => builder,
      is: () => builder,
      order: () => builder,
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => {
        if (error !== undefined) {
          return Promise.resolve({ data: null, error }).then(resolve, reject)
        }
        const res = responses[table] ?? { data: [], error: null }
        return Promise.resolve({ data: res.data ?? [], error: res.error ?? null }).then(resolve, reject)
      },
    }
    return builder
  })
  const rpc = vi.fn(async (_fn: string, params: Record<string, unknown>) => ({
    data: `user-1:${String(params.p_chapter_id)}:${String(params.p_block_id)}:${String(params.p_item_id)}:${String(params.p_exercise_version)}`,
    error: null,
  }))
  return { from, rpc, client: { from, rpc } as unknown as SupabaseClient }
}

beforeAll(async () => {
  await loadVolumeDefinition('korean-general/book-1')
})

afterEach(() => {
  testDb = null
  testSupabaseClient = null
  streamFetch.mockClear()
  clearReadCache()
  resetToasts()
})

describe('EbookReaderScreen online-first and download-only sync', () => {
  it('reads online directly without auto-subscribing PowerSync and subscribes only when clicking Download offline', async () => {
    const db = createDb({ downloaded: false })
    testDb = db
    const mock = createOnlineReaderClient()
    testSupabaseClient = mock.client

    await renderWithRouter(
      <EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />,
      '/ebooks/eb-1/chapters/ch-1',
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'Bài 1: Đọc trực tuyến' })).toBeInTheDocument()
    expect(screen.getByText('Trực tuyến')).toBeInTheDocument()
    expect(streamFetch).not.toHaveBeenCalled()

    const downloadBtn = screen.getByRole('button', { name: 'Tải về đọc ngoại tuyến' })
    await userEvent.click(downloadBtn)

    await waitFor(async () => {
      const row = await db.getOptional<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM user_ebook_library WHERE ebook_id = ?',
        ['eb-1'],
      )
      expect(row?.deleted_at).toBeNull()
    })
    expect(streamFetch).toHaveBeenCalledTimes(1)
    expect(streamFetch).toHaveBeenCalledWith('ebook_content', { ebook_id: 'eb-1' }, expect.any(Number))
  })

  it('shows offline network-required notice with Retry when non-downloaded chapter fails offline', async () => {
    testDb = createDb({ downloaded: false })
    const mock = createOnlineReaderClient(new TypeError('Failed to fetch'))
    testSupabaseClient = mock.client

    await renderWithRouter(
      <EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />,
      '/ebooks/eb-1/chapters/ch-1',
    )

    expect(await screen.findByText('Cần kết nối mạng để đọc chương này')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    expect(streamFetch).not.toHaveBeenCalled()
  })

  it('reads downloaded book offline without calling Supabase and displays Offline ready badge', async () => {
    testDb = createDb({ downloaded: true })
    const mock = createOnlineReaderClient()
    testSupabaseClient = mock.client

    await renderWithRouter(
      <EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />,
      '/ebooks/eb-1/chapters/ch-1',
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'Bài 1: Đã tải' })).toBeInTheDocument()
    expect(screen.getByText('Đã tải ngoại tuyến')).toBeInTheDocument()
    expect(mock.from).not.toHaveBeenCalled()
    expect(streamFetch).not.toHaveBeenCalled()
  })

  it('keeps selected online exercise answers visible and persists change + check via fc_ebooks_record_answer_event RPC', async () => {
    const db = createDb({ downloaded: false })
    testDb = db
    const mock = createOnlineReaderClient()
    testSupabaseClient = mock.client

    await renderWithRouter(
      <EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />,
      '/ebooks/eb-1/chapters/ch-1',
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'Bài 1: Đọc trực tuyến' })).toBeInTheDocument()
    await waitFor(() => {
      expect(document.querySelector('[data-ebook-mode="crafted"]')).not.toBeNull()
    })

    await waitFor(() => expect(document.querySelector('[data-book]')).not.toBeNull())
    const optO = screen.getByRole('button', { name: 'Đúng (O)' })
    await userEvent.click(optO)

    await waitFor(() => {
      expect(mock.rpc).toHaveBeenCalledWith(
        'fc_ebooks_record_answer_event',
        expect.objectContaining({
          p_block_id: 'blk-ox',
          p_item_id: 'q1',
          p_answer_json: { kind: 'choice', optionIds: ['opt-o'] },
          p_is_checked: false,
          p_deleted_at: null,
        }),
      )
    })

    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))

    await waitFor(() => {
      expect(mock.rpc).toHaveBeenCalledWith(
        'fc_ebooks_record_answer_event',
        expect.objectContaining({
          p_block_id: 'blk-ox',
          p_item_id: 'q1',
          p_is_checked: true,
          p_is_correct: true,
          p_deleted_at: null,
        }),
      )
    })
  })
})
