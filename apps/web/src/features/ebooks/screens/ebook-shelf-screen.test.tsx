import type { SupabaseClient } from '@supabase/supabase-js'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { clearReadCache } from '@/shared/hooks/use-live-read'

import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { EbookShelfScreen } from './ebook-shelf-screen'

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

afterEach(() => {
  testDb = null
  testSupabaseClient = null
  clearReadCache()
})

describe('EbookShelfScreen (SCR-C-EBOOKS)', () => {
  it('shows empty state when no published books exist', async () => {
    testDb = createMockDb({ withBooks: false })
    await renderWithRouter(<EbookShelfScreen />, '/ebooks')

    expect(await screen.findByText('Chưa có sách giáo trình nào')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /thử nghiệm/i })).not.toBeInTheDocument()
  })

  it('shows each book once in one shelf grouped by series, and filters it by downloaded and level (ST-C-EBOOKS-LIBRARY-FILTER)', async () => {
    testDb = createMockDb({ withBooks: true })
    const { container } = await renderWithRouter(<EbookShelfScreen />, '/ebooks')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sách giáo trình' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Đã tải ngoại tuyến' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Tiếng Hàn tổng hợp' })).toBeInTheDocument()
    expect(container.querySelector('[data-part="band/lb"]')).toHaveTextContent('Đã tải ngoại tuyến')
    expect(screen.getByRole('link', { name: 'Mở sách' })).toHaveAttribute('href', '/ebooks/eb-1')

    const catalogueSection = screen.getByRole('region', { name: 'Tủ giáo trình' })
    const links = within(catalogueSection).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/ebooks/eb-1', '/ebooks/eb-2'])

    await userEvent.click(screen.getByRole('button', { name: 'Đã tải ngoại tuyến (1)' }))
    expect(within(catalogueSection).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/ebooks/eb-1'])

    await userEvent.click(screen.getByRole('button', { name: 'Sơ cấp 2' }))
    expect(screen.getByText('Không có cuốn sách nào phù hợp')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mở sách' })).toHaveAttribute('href', '/ebooks/eb-1')
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ bộ lọc' }))
    expect(within(catalogueSection).getAllByRole('link')).toHaveLength(2)
  })

  it('reads a cover address once and reuses it when the shelf opens again', async () => {
    const coverUrl = 'https://media.example/shelf-cover-1.webp'
    const invoke = vi.fn().mockResolvedValue({ data: { urls: { 'shelf-cover-1': coverUrl } }, error: null })
    testDb = createMockDb({ withBooks: true })
    testSupabaseClient = Object.assign(createOnlineShelfClient(undefined, 'shelf-cover-1'), { functions: { invoke } })

    const first = await renderWithRouter(<EbookShelfScreen />, '/ebooks')
    await waitFor(() => expect(document.querySelector(`img[src="${coverUrl}"]`)).not.toBeNull())
    first.unmount()

    await renderWithRouter(<EbookShelfScreen />, '/ebooks')
    await waitFor(() => expect(document.querySelector(`img[src="${coverUrl}"]`)).not.toBeNull())
    expect(invoke).toHaveBeenCalledTimes(1)
  })

  it('holds the book in progress in the dark block with a direct resume button (ST-C-EBOOKS-LOADED)', async () => {
    testDb = createMockDb({ withBooks: true, withProgress: true })
    const { container } = await renderWithRouter(<EbookShelfScreen />, '/ebooks')

    expect(await screen.findByRole('heading', { level: 1, name: 'Sách giáo trình' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Sơ cấp 1' })).toBeInTheDocument()
    expect(container.querySelector('[data-part="band/lb"]')).toHaveTextContent('Đang học')
    const resumeLink = screen.getByRole('link', { name: 'Đọc tiếp' })
    expect(resumeLink).toHaveAttribute('href', '/ebooks/eb-1/chapters/ch-1')
    expect(resumeLink).toHaveAttribute('data-primary-action')
    expect(screen.getByRole('link', { name: 'Xem mục lục' })).toHaveAttribute('href', '/ebooks/eb-1')
    assertScreenContracts(container)
  })

  it('loads online-first with local downloaded merge and falls back to local SQLite offline', async () => {
    testDb = createMockDb({ withBooks: true })
    testSupabaseClient = createOnlineShelfClient()

    const onlineView = await renderWithRouter(<EbookShelfScreen />, '/ebooks')
    const catalogueOnline = await screen.findByRole('region', { name: 'Tủ giáo trình' })
    expect(within(catalogueOnline).getByText('Sơ cấp 1 (Online)', { selector: '[data-free-name]' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đã tải ngoại tuyến (1)' })).toBeInTheDocument()
    onlineView.unmount()

    testSupabaseClient = createOnlineShelfClient(new TypeError('Failed to fetch'))
    clearReadCache()
    const offlineView = await renderWithRouter(<EbookShelfScreen />, '/ebooks')
    const catalogueOffline = await screen.findByRole('region', { name: 'Tủ giáo trình' })
    expect(within(catalogueOffline).getByText('Sơ cấp 1', { selector: '[data-free-name]' })).toBeInTheDocument()
    offlineView.unmount()

    testDb = createMockDb({ withBooks: false })
    clearReadCache()
    await renderWithRouter(<EbookShelfScreen />, '/ebooks')
    expect(await screen.findByText('Không thể tải danh sách ebook')).toBeInTheDocument()
  })
})
