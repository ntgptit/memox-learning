import { loadVolumeDefinition } from '@memox/ebook-templates/registry'
import type { SupabaseClient } from '@supabase/supabase-js'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetToasts } from '@/shared/hooks/use-toast'

import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { EbookDetailScreen } from './ebook-detail-screen'

type TestDbWithWatch = SqliteTestDatabase & {
  onChangeWithCallback: (handler: { onChange: () => void | Promise<void> }) => () => void
  notifyChange: () => void
}

let testDb: TestDbWithWatch | null = null
let testSupabaseClient: SupabaseClient | null = null
const streamFetch = vi.fn(() => Promise.resolve())
const streamEvict = vi.fn(() => Promise.resolve())

vi.mock('@/infrastructure/powersync/use-local-database', () => ({
  useLocalDatabase: () => testDb,
}))

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () => testSupabaseClient,
}))

vi.mock('@/infrastructure/powersync/sync-streams', () => ({
  useSyncStreams: () => ({
    fetch: streamFetch,
    evict: streamEvict,
  }),
}))

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    state: { status: 'signedIn', session: { user: { id: 'user-1' } } },
  }),
}))

function createDb({
  withBook,
  inLibrary,
  downloaded = inLibrary,
}: {
  withBook: boolean
  inLibrary: boolean
  downloaded?: boolean
}): TestDbWithWatch {
  const db = new SqliteTestDatabase(localSchemaSql())
  const listeners = new Set<() => void | Promise<void>>()
  if (withBook) {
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
        ('ch-1', 'eb-1', 1, 'Bài 1: Giới thiệu', '31–50', 'rev-1', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    `)
  }
  if (inLibrary) {
    db.raw.exec(`
      INSERT INTO user_ebook_library (id, user_id, ebook_id, added_at, deleted_at, created_at, updated_at) VALUES
        ('user-1:eb-1', 'user-1', 'eb-1', '2026-12-10T00:00:00.000Z', NULL, '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    `)
  }
  if (downloaded) {
    db.raw.exec(`
      INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, published_at) VALUES
        ('rev-1', 'ch-1', 'eb-1', 1, 'korean-general/book-1', 1, '{}', '2026-12-10T00:00:00.000Z');
    `)
  }
  const origWrite = db.writeTransaction.bind(db)
  const notifyChange = () => {
    for (const listener of listeners) void listener()
  }
  db.writeTransaction = async (fn) => {
    const result = await origWrite(fn)
    notifyChange()
    return result
  }
  return Object.assign(db, {
    onChangeWithCallback: (handler: { onChange: () => void | Promise<void> }) => {
      listeners.add(handler.onChange)
      return () => {
        listeners.delete(handler.onChange)
      }
    },
    notifyChange,
  })
}

function createOnlineDetailClient(error?: unknown): SupabaseClient {
  const responses: Record<string, { data?: unknown; error?: unknown }> = {
    ebooks: {
      data: [
        {
          id: 'eb-1',
          series_id: 's1',
          slug: 'book-1',
          title: 'Sơ cấp 1 (Online)',
          level: 'Sơ cấp 1',
          template_key: 'korean-general/book-1',
          fidelity_tier: 'crafted_page',
          source_language_id: 5,
          cover_media_id: null,
        },
      ],
    },
    ebook_series: { data: [{ id: 's1', title: 'Tiếng Hàn tổng hợp', description: 'Giáo trình trực tuyến' }] },
    ebook_chapters: {
      data: [
        {
          id: 'ch-1',
          ebook_id: 'eb-1',
          chapter_number: 1,
          title: 'Bài 1: Giới thiệu',
          page_label_range: '31–50',
          published_revision_id: 'rev-1',
          estimated_size_bytes: 12000,
        },
      ],
    },
    ebook_translation_languages: {
      data: [{ language_id: 2, position: 1, languages: { code: 'vi', name: 'Vietnamese' } }],
    },
    user_ebook_library: { data: [] },
    user_ebook_book_progress: { data: [] },
    user_ebook_chapter_progress: { data: [] },
  }
  return {
    from: (table: string) => {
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
    },
  } as unknown as SupabaseClient
}

function createStalledDetailClient(): SupabaseClient {
  const builder = {
    select: () => builder,
    eq: () => builder,
    is: () => builder,
    order: () => builder,
    then: () => new Promise(() => undefined),
  }
  return { from: () => builder } as unknown as SupabaseClient
}

beforeAll(async () => {
  await loadVolumeDefinition('korean-general/book-1')
})

afterEach(() => {
  testDb = null
  testSupabaseClient = null
  streamFetch.mockClear()
  streamEvict.mockClear()
  clearReadCache()
  resetToasts()
})

describe('EbookDetailScreen (SCR-C-EBOOK-DETAIL)', () => {
  it('downloads book for offline on click and requires ConfirmDialog before removing download', async () => {
    const db = createDb({ withBook: true, inLibrary: false })
    testDb = db
    testSupabaseClient = null

    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1' })).toBeInTheDocument()
    const downloadButton = screen.getByRole('button', { name: 'Tải về đọc ngoại tuyến' })
    await userEvent.click(downloadButton)

    await waitFor(async () => {
      const row = await db.getOptional<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM user_ebook_library WHERE ebook_id = ?',
        ['eb-1'],
      )
      expect(row?.deleted_at).toBeNull()
    })
    expect(streamFetch).toHaveBeenCalledWith('ebook_content', { ebook_id: 'eb-1' }, expect.any(Number))

    const removeButton = await screen.findByRole('button', { name: 'Xóa bản tải về' })
    await userEvent.click(removeButton)

    const dialog = await screen.findByRole('alertdialog', { name: 'Xóa bản tải về ngoại tuyến?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
    expect(streamEvict).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Xóa bản tải về' }))
    const dialogAgain = await screen.findByRole('alertdialog', { name: 'Xóa bản tải về ngoại tuyến?' })
    await userEvent.click(within(dialogAgain).getByRole('button', { name: 'Xóa bản tải về' }))

    await waitFor(async () => {
      const row = await db.getOptional<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM user_ebook_library WHERE ebook_id = ?',
        ['eb-1'],
      )
      expect(row?.deleted_at).not.toBeNull()
    })
    expect(streamEvict).toHaveBeenCalledWith('ebook_content', { ebook_id: 'eb-1' })
  })

  it('loads online detail when local SQLite has no book row yet and supports explicit download', async () => {
    const db = createDb({ withBook: false, inLibrary: false })
    testDb = db
    testSupabaseClient = createOnlineDetailClient()

    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1 (Online)' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tải về đọc ngoại tuyến' }))

    expect(await screen.findByRole('button', { name: 'Xóa bản tải về' })).toBeInTheDocument()
    expect(streamFetch).toHaveBeenCalledWith('ebook_content', { ebook_id: 'eb-1' }, expect.any(Number))
  })

  it('shows offline notice when not downloaded and network fails, but opens downloaded book offline', async () => {
    testDb = createDb({ withBook: false, inLibrary: false })
    testSupabaseClient = createOnlineDetailClient(new TypeError('Failed to fetch'))

    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')
    expect(await screen.findByText('Cần kết nối mạng để mở cuốn sách này')).toBeInTheDocument()

    testDb = createDb({ withBook: true, inLibrary: true })
    clearReadCache()
    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1' })).toBeInTheDocument()
    expect(screen.getByText('Đã tải ngoại tuyến')).toBeInTheDocument()
  })

  it('opens a book downloaded to the device while the server has not answered yet', async () => {
    testDb = createDb({ withBook: true, inLibrary: true })
    testSupabaseClient = createStalledDetailClient()

    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1' })).toBeInTheDocument()
    expect(screen.getByText('Đã tải ngoại tuyến')).toBeInTheDocument()
  })

  it('keeps the last server answer on screen when the book opens again before the server answers', async () => {
    testDb = createDb({ withBook: false, inLibrary: false })
    testSupabaseClient = createOnlineDetailClient()
    const first = await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1 (Online)' })).toBeInTheDocument()
    first.unmount()

    testSupabaseClient = Object.assign(testSupabaseClient, { from: createStalledDetailClient().from })
    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1 (Online)' })).toBeInTheDocument()
  })

  it('renders Dark Stage Hero, inline language selector in TOC, and distinct chapter completion states', async () => {
    const db = createDb({ withBook: true, inLibrary: true })
    db.raw.exec(`
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-2', 'eb-1', 2, 'Bài 2: Trường học', '51–70', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('ch-3', 'eb-1', 3, 'Bài 3: Sinh hoạt hằng ngày', '71–90', 'rev-3', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at, created_at, updated_at) VALUES
        ('user-1:eb-1', 'user-1', 'eb-1', 'ch-2', 'p1', 'b1', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('user-1:ch-1', 'user-1', 'eb-1', 'ch-1', 'rev-1', 'p1', 'b1', 0, 5, 100, '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z'),
        ('user-1:ch-2', 'user-1', 'eb-1', 'ch-2', 'rev-2', 'p1', 'b1', 0, 2, 40, '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z');
    `)
    testDb = db
    testSupabaseClient = null

    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sơ cấp 1' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đọc tiếp' })).toHaveAttribute('href', '/ebooks/eb-1/chapters/ch-2')

    const toc = screen.getByRole('region', { name: 'Mục lục bài học' })
    expect(within(toc).getByRole('combobox', { name: 'Ngôn ngữ giải thích' })).toBeInTheDocument()
    expect(within(toc).getByText('Hoàn thành')).toBeInTheDocument()
    expect(within(toc).getByText('Đang học')).toBeInTheDocument()
    expect(within(toc).getByText('Đọc 40%')).toBeInTheDocument()
    expect(within(toc).getByText('Bài 1 · Trang 31–50')).toBeInTheDocument()
  })

  it('names the chapters in the explanation language and keeps the printed title of the others', async () => {
    const db = createDb({ withBook: true, inLibrary: true })
    db.raw.exec(`
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, title_translations, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-2', 'eb-1', 2, 'Tenses', '{"en":"Tenses","vi":"Thì"}', '41–58', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('ch-3', 'eb-1', 3, '시제', '{}', '59–60', 'rev-3', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    `)
    testDb = db
    testSupabaseClient = null

    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')

    const toc = await screen.findByRole('region', { name: 'Mục lục bài học' })
    expect(within(toc).getByText('Thì')).toHaveAttribute('lang', 'vi')
    expect(within(toc).queryByText('Tenses')).toBeNull()
    expect(within(toc).getByText('시제')).toHaveAttribute('lang', 'ko')
  })

  it('shows pending offline status when in library without local revisions and uses default-sized secondary actions', async () => {
    testDb = createDb({ withBook: true, inLibrary: true, downloaded: false })
    testSupabaseClient = null

    const { container } = await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')

    expect(await screen.findByText('Trong tủ · chưa tải xong')).toBeInTheDocument()
    expect(screen.queryByText('Đã tải ngoại tuyến')).toBeNull()
    expect(screen.getByRole('button', { name: 'Tải về máy' })).toHaveAttribute('data-size', 'default')
    expect(screen.getByRole('button', { name: 'Xóa bản tải về' })).toHaveAttribute('data-size', 'default')
    assertScreenContracts(container)
  })

  it('requires both reading 100% and all practice exercises checked before showing a chapter as done', async () => {
    const db = createDb({ withBook: true, inLibrary: true, downloaded: false })
    const chapterDoc = JSON.stringify({
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-worked',
          pageOrder: 1,
          pageLabel: '14',
          pageKind: 'exercise',
          studyGuideMode: 'worked-example',
          blocks: [
            {
              blockId: 'ex-we',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  { itemId: 'w1', options: [{ optionId: 'w1-a', label: 'A' }, { optionId: 'w1-b', label: 'B' }], correctOptionIds: ['w1-a'] },
                ],
              },
            },
          ],
        },
        {
          pageId: 'p-practice',
          pageOrder: 2,
          pageLabel: '15',
          pageKind: 'exercise',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'ex-ac',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  { itemId: 'i1', options: [{ optionId: 'i1-a', label: 'A' }, { optionId: 'i1-b', label: 'B' }], correctOptionIds: ['i1-a'] },
                  { itemId: 'i2', options: [{ optionId: 'i2-a', label: 'A' }, { optionId: 'i2-b', label: 'B' }], correctOptionIds: ['i2-b'] },
                ],
              },
            },
          ],
        },
      ],
    })
    db.raw.exec(`
      UPDATE ebook_chapters SET published_revision_id = 'rev-ex-1' WHERE id = 'ch-1';
      INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, published_at) VALUES
        ('rev-ex-1', 'ch-1', 'eb-1', 1, 'topik/topik-2-recipe', 1, '${chapterDoc}', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('user-1:ch-1', 'user-1', 'eb-1', 'ch-1', 'rev-ex-1', 'p-practice', 'ex-ac', 0, 1, 100, '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.000Z');
      INSERT INTO user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json, is_checked, is_correct, client_event_at, deleted_at, created_at, updated_at) VALUES
        ('user-1:ch-1:ex-ac:i1:1', 'user-1', 'eb-1', 'ch-1', 'rev-ex-1', 1, 'ex-ac', 'i1', '{"kind":"choice","optionIds":["i1-a"]}', 1, 1, '2026-12-14T10:01:00.000Z', NULL, '2026-12-14T10:01:00.000Z', '2026-12-14T10:01:00.000Z');
    `)
    testDb = db
    testSupabaseClient = null

    const firstRender = await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')
    const toc = await screen.findByRole('region', { name: 'Mục lục bài học' })
    expect(within(toc).queryByText('Hoàn thành')).toBeNull()
    expect(within(toc).getByText('Đọc 100%')).toBeInTheDocument()
    expect(within(toc).getByText('Bài tập 1/2')).toBeInTheDocument()
    expect(screen.getByText('Đã đọc 100%')).toBeInTheDocument()
    expect(screen.getByText('Bài tập 1/2 câu')).toBeInTheDocument()
    firstRender.unmount()

    db.raw.exec(`
      INSERT INTO user_ebook_answers (id, user_id, ebook_id, chapter_id, revision_id, exercise_version, block_id, item_id, answer_json, is_checked, is_correct, client_event_at, deleted_at, created_at, updated_at) VALUES
        ('user-1:ch-1:ex-ac:i2:1', 'user-1', 'eb-1', 'ch-1', 'rev-ex-1', 1, 'ex-ac', 'i2', '{"kind":"choice","optionIds":["i2-b"]}', 1, 1, '2026-12-14T10:02:00.000Z', NULL, '2026-12-14T10:02:00.000Z', '2026-12-14T10:02:00.000Z');
    `)
    clearReadCache()
    await renderWithRouter(<EbookDetailScreen ebookId="eb-1" />, '/ebooks/eb-1')
    const tocDone = await screen.findByRole('region', { name: 'Mục lục bài học' })
    expect(within(tocDone).getByText('Hoàn thành')).toBeInTheDocument()
    expect(within(tocDone).getByText('Bài tập 2/2')).toBeInTheDocument()
  })
})
