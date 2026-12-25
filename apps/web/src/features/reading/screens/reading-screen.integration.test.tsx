import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router'
import type { SupabaseClient } from '@supabase/supabase-js'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { clearReadCache } from '@/shared/hooks/use-live-read'

import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithIntl } from '../../../../tests/render'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { parseReadSearch } from '../domain/read-search'

import { ReadingScreen } from './reading-screen'

let testDb: SqliteTestDatabase | null = null
let testSupabaseClient: SupabaseClient | null = null

vi.mock('@/infrastructure/powersync/use-local-database', () => ({
  useLocalDatabase: () => testDb,
}))

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () => testSupabaseClient,
}))

function createMockDb(options: { withBooks: boolean; withProgress?: boolean }): SqliteTestDatabase {
  const db = new SqliteTestDatabase(localSchemaSql())
  if (options.withBooks) {
    db.raw.exec(`
      INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at) VALUES
        ('series-1', 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình tương tác', 5, 1, '2026-12-10T00:00:00.000Z');
      INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES
        ('eb-1', 'series-1', 'book-1', 'Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z'),
        ('eb-2', 'series-1', 'book-2', 'Sơ cấp 2', 'Sơ cấp 2', 'korean-general/book-2', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-1', 'eb-1', 1, 'Bài 1: Giới thiệu', '31–50', 'rev-1', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, published_at) VALUES
        ('rev-1', 'ch-1', 'eb-1', 1, 'korean-general/book-1', 1, '{}', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_library (id, user_id, ebook_id, added_at, deleted_at, created_at, updated_at) VALUES
        ('u1:eb-1', 'u1', 'eb-1', '2026-12-10T00:00:00.000Z', NULL, '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    `)
    if (options.withProgress) {
      db.raw.exec(`
        INSERT INTO user_ebook_book_progress (id, user_id, ebook_id, chapter_id, page_id, block_id, read_at, created_at, updated_at) VALUES
          ('u1:eb-1', 'u1', 'eb-1', 'ch-1', 'p1', 'b1', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z');
        INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
          ('u1:ch-1', 'u1', 'eb-1', 'ch-1', 'rev-1', 'p1', 'b1', 0, 2, 45, '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z');
      `)
    }
  }
  return Object.assign(db, {
    onChangeWithCallback: () => () => undefined,
  })
}

function createOnlineShelfClient(error?: unknown, coverMediaId: string | null = null): SupabaseClient {
  const responses: Record<string, { data?: unknown; error?: unknown }> = {
    ebook_series: {
      data: [{ id: 'series-1', slug: 'korean-general', title: 'Tiếng Hàn tổng hợp', description: null, language_id: 5, cover_media_id: null, sort_order: 1 }],
    },
    ebooks: {
      data: [
        { id: 'eb-1', series_id: 'series-1', slug: 'book-1', title: 'Sơ cấp 1 (Online)', level: 'Sơ cấp 1', template_key: 'korean-general/book-1', fidelity_tier: 'crafted_page', source_language_id: 5, cover_media_id: coverMediaId },
        { id: 'eb-2', series_id: 'series-1', slug: 'book-2', title: 'Sơ cấp 2 (Online)', level: 'Sơ cấp 2', template_key: 'korean-general/book-2', fidelity_tier: 'crafted_page', source_language_id: 5, cover_media_id: null },
      ],
    },
    ebook_chapters: { data: [{ id: 'ch-1', ebook_id: 'eb-1' }] },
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

function createStalledShelfClient(): SupabaseClient {
  const builder = {
    select: () => builder,
    eq: () => builder,
    is: () => builder,
    order: () => builder,
    then: () => new Promise(() => undefined),
  }
  return { from: () => builder } as unknown as SupabaseClient
}

afterEach(() => {
  testDb = null
  testSupabaseClient = null
  clearReadCache()
})

async function openRead(path = '/read') {
  const root = createRootRoute()
  const site = createRoute({ getParentRoute: () => root, id: '_app', component: Outlet })
  const read = createRoute({ getParentRoute: () => site, path: '/read', validateSearch: parseReadSearch, component: ReadingScreen })
  const router = createRouter({ routeTree: root.addChildren([site.addChildren([read])]), history: createMemoryHistory({ initialEntries: [path] }) })
  const result = renderWithIntl(<RouterProvider router={router} />)
  await router.load()
  return { ...result, router }
}

const hrefsIn = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('link').map((link) => link.getAttribute('href'))

describe('ReadingScreen (SCR-C-READ)', () => {
  it('says there is nothing to read yet (ST-C-READ-EMPTY)', async () => {
    testDb = createMockDb({ withBooks: false })
    await openRead()
    expect(await screen.findByText('Chưa có gì để đọc')).toBeInTheDocument()
  })

  it('shows a shelf per series and keeps kind, level and tab in the address (ST-C-READ-LOADED)', async () => {
    testDb = createMockDb({ withBooks: true })
    const { container, router } = await openRead()
    expect(await screen.findByRole('heading', { level: 2, name: 'Tiếng Hàn tổng hợp' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Đọc' })).toBeInTheDocument()
    expect(hrefsIn('Tiếng Hàn tổng hợp')).toEqual(['/ebooks/eb-1', '/ebooks/eb-2'])
    expect(screen.getByRole('link', { name: 'Xem tất cả: Tiếng Hàn tổng hợp' })).toHaveAttribute('href', '/read?kind=book')
    expect(screen.queryByRole('button', { name: 'Lọc truyện' })).not.toBeInTheDocument()
    assertScreenContracts(container)

    await userEvent.click(screen.getByRole('link', { name: 'Thư viện của tôi' }))
    await waitFor(() => expect(hrefsIn('Sách')).toEqual(['/ebooks/eb-1']))
    expect(router.state.location.search).toEqual({ tab: 'library' })

    expect(screen.getByRole('combobox', { name: 'Trình độ' }).parentElement).toBe(screen.getByRole('combobox', { name: 'Loại' }).parentElement)
    await userEvent.click(screen.getByRole('combobox', { name: 'Loại' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Truyện' }))
    expect(await screen.findByText('Thư viện còn trống')).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ tab: 'library', kind: 'story' })
    expect(screen.getByRole('button', { name: 'Lọc truyện' })).toBeInTheDocument()
  })

  it('holds the book being read in the dark block, with its resume button (ACT-C-READ-CONTINUE)', async () => {
    testDb = createMockDb({ withBooks: true, withProgress: true })
    const { container } = await openRead('/read?kind=story')
    const resume = await screen.findByRole('link', { name: 'Đọc tiếp' })
    expect(resume).toHaveAttribute('href', '/ebooks/eb-1/chapters/ch-1')
    expect(resume).toHaveAttribute('data-primary-action')
    expect(container.querySelectorAll('[data-part="band"]')).toHaveLength(1)
  })

  it('clears a filter that matches nothing (ST-C-READ-NO-MATCH, ACT-C-READ-CLEAR)', async () => {
    testDb = createMockDb({ withBooks: true })
    const { router } = await openRead('/read?kind=story&q=zzz')
    expect(await screen.findByText('Không có gì khớp bộ lọc')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ bộ lọc' }))
    expect(await screen.findByRole('list', { name: 'Tiếng Hàn tổng hợp' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({})
  })

  it('reads a cover address once and reuses it when the page opens again', async () => {
    const coverUrl = 'https://media.example/shelf-cover-1.webp'
    const invoke = vi.fn().mockResolvedValue({ data: { urls: { 'shelf-cover-1': coverUrl } }, error: null })
    testDb = createMockDb({ withBooks: true })
    testSupabaseClient = Object.assign(createOnlineShelfClient(undefined, 'shelf-cover-1'), { functions: { invoke } })

    const first = await openRead()
    await waitFor(() => expect(document.querySelector(`img[src="${coverUrl}"]`)).not.toBeNull())
    first.unmount()

    await openRead()
    await waitFor(() => expect(document.querySelector(`img[src="${coverUrl}"]`)).not.toBeNull())
    expect(invoke).toHaveBeenCalledTimes(1)
  })

  it('reads books online first, falls back to the device offline, and says so when neither works (ST-C-READ-ERROR)', async () => {
    testDb = createMockDb({ withBooks: true })
    testSupabaseClient = createOnlineShelfClient()
    const online = await openRead()
    expect(await screen.findAllByText('Sơ cấp 1 (Online)', { selector: '[data-free-name]' })).toHaveLength(2)
    online.unmount()

    testSupabaseClient = createOnlineShelfClient(new TypeError('Failed to fetch'))
    clearReadCache()
    const offline = await openRead()
    expect(await screen.findAllByText('Sơ cấp 1', { selector: '[data-free-name]' })).toHaveLength(2)
    offline.unmount()

    testDb = createMockDb({ withBooks: false })
    clearReadCache()
    await openRead()
    expect(await screen.findByText('Chưa tải được trang Đọc')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })

  it('shows the books held on the device while the server has not answered yet', async () => {
    testDb = createMockDb({ withBooks: true })
    testSupabaseClient = createStalledShelfClient()
    await openRead()
    expect(await screen.findAllByText('Sơ cấp 1', { selector: '[data-free-name]' })).toHaveLength(2)
  })

  it('keeps the last server shelf on screen when the page opens again before the server answers', async () => {
    testDb = createMockDb({ withBooks: false })
    testSupabaseClient = createOnlineShelfClient()
    const first = await openRead()
    expect(await screen.findAllByText('Sơ cấp 1 (Online)', { selector: '[data-free-name]' })).toHaveLength(2)
    first.unmount()

    testSupabaseClient = Object.assign(testSupabaseClient, { from: createStalledShelfClient().from })
    await openRead()
    expect(await screen.findAllByText('Sơ cấp 1 (Online)', { selector: '[data-free-name]' })).toHaveLength(2)
  })
})
