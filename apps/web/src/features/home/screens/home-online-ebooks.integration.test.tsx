import type { SupabaseClient } from '@supabase/supabase-js'
import { screen } from '@testing-library/react'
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

describe('HomeScreen online ebook reads', () => {
  it('lists a book that exists only online without reading any table more often than the others', async () => {
    const { db } = await studyFixture()
    const { client, tables } = recordingClient()
    mock.db = db
    mock.client = client
    await renderWithRouter(<HomeScreen />)
    const link = await screen.findByRole('link', { name: /Sách chỉ có trên mạng/ })
    expect(link).toHaveAttribute('href', '/ebooks/eb-online')
    const counts = countByTable(tables)
    expect(Object.keys(counts).sort()).toEqual(['ebook_chapters', 'ebook_series', 'ebooks', 'user_ebook_book_progress', 'user_ebook_chapter_progress'])
    expect(new Set(Object.values(counts)).size).toBe(1)
  })
})
