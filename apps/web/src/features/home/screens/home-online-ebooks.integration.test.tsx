import type { SupabaseClient } from '@supabase/supabase-js'
import { act, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearReadCache } from '@/shared/hooks/use-live-read'

import { renderWithRouter } from '../../../../tests/router'
import { studyFixture } from '../../../../tests/study-reflection-fixture'
import { HomeScreen } from './home-screen'

const mock = vi.hoisted(() => ({ db: null as unknown, client: null as unknown }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => mock.db }))
vi.mock('@/infrastructure/supabase/client', async (load) => ({ ...await load<typeof import('@/infrastructure/supabase/client')>(), getSupabaseClient: () => mock.client }))
vi.mock('@/features/auth', async (load) => ({ ...await load<typeof import('@/features/auth')>(), useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'user-1', user_metadata: {}, email: 'test@example.test' } } } }) }))
vi.mock('@/features/exams', async (load) => ({ ...await load<typeof import('@/features/exams')>(), useExamHomeSummary: () => ({ status: 'ready', summary: { running: null, openExamCount: 0, closedAttemptCount: 0 } }), useExamHomeSamples: () => [] }))
vi.mock('@/features/classes', async (load) => ({ ...await load<typeof import('@/features/classes')>(), useMyClasses: () => ({ state: { status: 'ready', value: [] } }), useMyAssignments: () => ({ state: { status: 'ready', value: [] } }) }))
vi.mock('@/features/curated', async (load) => ({ ...await load<typeof import('@/features/curated')>(), listLibrary: async () => [] }))
vi.mock('@/features/settings', async (load) => ({ ...await load<typeof import('@/features/settings')>(), useMyProfile: () => ({ profile: null, save: async () => false }) }))
vi.mock('@/features/media', async (load) => ({ ...await load<typeof import('@/features/media')>(), usePublishedMediaUrls: () => ({}) }))
beforeEach(() => clearReadCache())

const ONLINE_ROWS: Record<string, unknown[]> = {
  ebook_series: [{ id: 's-1', slug: 'kg', title: 'Tiếng Hàn tổng hợp', description: null, language_id: 5, cover_media_id: null, sort_order: 1 }],
  ebooks: [
    { id: 'eb-online', series_id: 's-1', slug: 'book-1', title: 'Sách chỉ có trên mạng', level: 'Sơ cấp 1', template_key: 'korean-general/book-1', fidelity_tier: 'crafted_page', source_language_id: 5, cover_media_id: null },
  ],
  ebook_chapters: [{ id: 'ch-1', ebook_id: 'eb-online', chapter_number: 1, title: 'Bài 1', published_revision_id: 'rev-1' }],
}

function recordingClient(): { client: SupabaseClient; tables: string[] } {
  const tables: string[] = []
  const client = {
    from: (table: string) => {
      tables.push(table)
      const builder = {
        select: () => builder,
        eq: () => builder,
        is: () => builder,
        order: () => builder,
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
          Promise.resolve({ data: ONLINE_ROWS[table] ?? [], error: null }).then(resolve, reject),
      }
      return builder
    },
  } as unknown as SupabaseClient
  return { client, tables }
}

function countByTable(tables: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const table of tables) counts[table] = (counts[table] ?? 0) + 1
  return counts
}

const LOOKUP_TABLES = ['ebook_chapters', 'ebook_series', 'ebooks', 'user_ebook_book_progress', 'user_ebook_chapter_progress']

function readsOfEachTable(times: number): Record<string, number> {
  return Object.fromEntries(LOOKUP_TABLES.map((table) => [table, times]))
}

async function openHome() {
  const { db } = await studyFixture()
  const { client, tables } = recordingClient()
  mock.db = db
  mock.client = client
  await renderWithRouter(<HomeScreen />)
  const link = await screen.findByRole('link', { name: /Sách chỉ có trên mạng/ })
  return { db, tables, link }
}

describe('HomeScreen online ebook reads', () => {
  it('lists a book that exists only online after reading each online table once', async () => {
    const { tables, link } = await openHome()
    expect(link).toHaveAttribute('href', '/ebooks/eb-online')
    expect(countByTable(tables)).toEqual(readsOfEachTable(1))
  })

  it('reads the online tables again when the reading progress on the device changes', async () => {
    const { db, tables } = await openHome()
    expect(countByTable(tables)).toEqual(readsOfEachTable(1))
    await act(async () => {
      await db.execute("INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at) VALUES ('s-local', 'local', 'Bộ trên máy', '', 5, 1, '2026-12-10T00:00:00.000Z')")
      await db.execute("INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES ('eb-local', 's-local', 'local-1', 'Sách trên máy', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z')")
      await db.execute("INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES ('ch-local', 'eb-local', 1, 'Bài 1', '1–2', 'rev-local', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z')")
      await db.execute("INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES ('user-1:ch-local', 'user-1', 'eb-local', 'ch-local', 'rev-local', 'p1', 'b1', 0, 1, 50, '2026-12-14T09:00:00.000Z', '2026-12-14T09:00:00.000Z', '2026-12-14T09:00:00.000Z')")
    })
    await waitFor(() => expect(countByTable(tables)).toEqual(readsOfEachTable(2)))
  })
})
