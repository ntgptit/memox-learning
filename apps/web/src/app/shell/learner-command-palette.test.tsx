import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '@/features/auth'
import { useAppearanceStore } from '@/shared/stores/appearance-store'

import { renderWithIntl } from '../../../tests/render'
import { localSchemaSql } from '../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../tests/sqlite-test-database'

import { LearnerFrame } from './learner-frame'
import { clearPaletteClassesCache } from './use-palette-classes'
import { clearPaletteEbooksCache } from './use-palette-ebooks'

const state = vi.hoisted(() => ({
  database: null as (SqliteTestDatabase & { onChangeWithCallback: () => () => void }) | null,
  classes: [] as { id: string; name: string; teacherName: string | null; joinedAt: string; archivedAt: string | null; showStudentList: boolean; illustrationKey: number | null }[],
  classesFail: false,
  onlineEbooks: [] as { id: string; title: string; level: string | null; seriesTitle: string; chapterCount: number }[],
}))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({
  useLocalDatabase: () => state.database,
}))

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () =>
    state.onlineEbooks.length > 0
      ? ({ rpc: () => Promise.resolve({ data: false, error: null }) } as never)
      : null,
}))

vi.mock('@/features/ebooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/ebooks')>()),
  fetchOnlinePaletteEbooks: () => Promise.resolve(state.onlineEbooks),
}))

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'learner-1', email: 'hoa@example.com' } } } }),
  useMyPermissions: () => ({ status: 'ready', permissions: [], fresh: true }),
}))

vi.mock('@/features/classes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/classes')>()),
  useTeachingAccess: () => ({ status: 'ready', canTeach: false, fresh: true }),
  useMyClasses: () => ({
    state: state.classesFail ? { status: 'error' as const } : { status: 'ready' as const, value: state.classes },
    reload: () => {},
  }),
}))

vi.mock('@/features/study', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/study')>()),
  useDueTotal: () => 7,
  useWarmOpenSessions: () => {},
}))

vi.mock('@/features/catalogue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/catalogue')>()),
  useWarmDeckList: () => {},
}))

vi.mock('@/features/stories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/stories')>()),
  useWarmStories: () => {},
}))

vi.mock('@/features/exams', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/exams')>()),
  useWarmExamHub: () => {},
}))

vi.mock('../providers/sync-context', () => ({
  useAppSync: () => ({ state: { status: 'idle' }, pendingChangeCount: async () => 0, signOut: async () => {} }),
}))

function openApp(initialPath = '/study') {
  const root = createRootRoute()
  const site = createRoute({
    getParentRoute: () => root,
    id: 'site',
    component: () => (
      <AuthContext value={{ state: { status: 'signedIn', session: { user: { id: 'learner-1', email: 'hoa@example.com' } } as never }, service: null }}>
        <LearnerFrame>
          <Outlet />
        </LearnerFrame>
      </AuthContext>
    ),
  })
  const routes = [
    createRoute({ getParentRoute: () => site, path: '/study', staticData: { nav: 'home' }, component: () => <p>study home</p> }),
    createRoute({ getParentRoute: () => site, path: '/study/today', staticData: { nav: 'home' }, component: () => <p>today page</p> }),
    createRoute({ getParentRoute: () => site, path: '/decks/new', staticData: { nav: 'decks' }, component: () => <p>new deck page</p> }),
    createRoute({ getParentRoute: () => site, path: '/decks/$deckId', staticData: { nav: 'decks' }, component: () => <p>deck detail</p> }),
    createRoute({ getParentRoute: () => site, path: '/decks/$deckId/cards/$cardId', staticData: { nav: 'decks' }, component: () => <p>card detail</p> }),
    createRoute({ getParentRoute: () => site, path: '/exams/$examId', staticData: { nav: 'exams' }, component: () => <p>exam detail</p> }),
    createRoute({ getParentRoute: () => site, path: '/ebooks', staticData: { nav: 'ebooks' }, component: () => <p>ebooks shelf</p> }),
    createRoute({ getParentRoute: () => site, path: '/ebooks/$ebookId', staticData: { nav: 'ebooks' }, component: () => <p>ebook detail</p> }),
    createRoute({ getParentRoute: () => site, path: '/stories/$storyId', staticData: { nav: 'stories' }, component: () => <p>story detail</p> }),
    createRoute({ getParentRoute: () => site, path: '/classes/$classId', staticData: { nav: 'myClasses' }, component: () => <p>class detail</p> }),
    createRoute({ getParentRoute: () => site, path: '/search', staticData: { nav: 'search' }, component: () => <p>search page</p> }),
  ]
  const router = createRouter({
    routeTree: root.addChildren([site.addChildren(routes)]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  })
  renderWithIntl(<RouterProvider router={router} />)
  return router
}

async function seedOfflineData() {
  const database = new SqliteTestDatabase(localSchemaSql())
  const now = '2026-12-13T00:00:00.000Z'
  await database.execute(
    `INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at)
     VALUES ('d1', 'learner-1', NULL, 1, 2, 'Món ăn Hàn Quốc', NULL, 0, ?, ?)`,
    [now, now],
  )
  await database.execute(`INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES ('c1', 'learner-1', 'd1', ?, ?)`, [now, now])
  await database.execute(
    `INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at)
     VALUES ('s1', 'learner-1', 'c1', 'first', '국수', ?, ?), ('s2', 'learner-1', 'c1', 'second', 'Mì sợi', ?, ?)`,
    [now, now, now, now],
  )
  await database.execute(
    `INSERT INTO exam_versions (id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at, exam, format, sections, blueprint)
     VALUES ('v1', 'e1', 1, 'sc1', 70, 200, 6000, ?, NULL, ?, ?, '[]', '{}')`,
    [now, JSON.stringify({ code: 'T1', title: 'TOPIK I Đề số 5' }), JSON.stringify({ code: 'topik1', name: 'TOPIK I' })],
  )
  await database.execute(
    `INSERT INTO stories (id, title, description, is_learnable, is_completed, first_published_at, updated_at)
     VALUES ('st1', 'Mùa thu Seoul', 'Truyện ngắn', 1, 1, ?, ?)`,
    [now, now],
  )
  await database.execute(
    `INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at)
     VALUES ('ser1', 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình', 5, 1, ?)`,
    [now],
  )
  await database.execute(
    `INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at)
     VALUES ('eb1', 'ser1', 'book-1', 'Tiếng Hàn tổng hợp · Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', ?, ?)`,
    [now, now],
  )
  state.database = Object.assign(database, { onChangeWithCallback: () => () => {} })
  state.classes = [
    { id: 'cl1', name: 'Lớp Sơ cấp 2A', teacherName: 'Cô Lan', joinedAt: now, archivedAt: null, showStudentList: true, illustrationKey: null },
  ]
}

describe('LearnerCommandPalette', () => {
  beforeEach(() => {
    state.database = null
    state.classes = []
    state.classesFail = false
    state.onlineEbooks = []
    clearPaletteClassesCache()
    clearPaletteEbooksCache()
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    useAppearanceStore.setState({ theme: 'light' })
  })

  it('opens on Cmd+K / Ctrl+K, searches local offline data across all pillars, and navigates on Enter', async () => {
    await seedOfflineData()
    const user = userEvent.setup()
    const router = openApp('/study')
    await screen.findByText('study home')

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', metaKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    expect(within(dialog).getByRole('option', { name: /Ôn thẻ đến hạn/ })).toBeInTheDocument()
    expect(await within(dialog).findByRole('option', { name: /Món ăn Hàn Quốc/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: /TOPIK I Đề số 5/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: /Tiếng Hàn tổng hợp · Sơ cấp 1/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: /Mùa thu Seoul/ })).toBeInTheDocument()
    expect(await within(dialog).findByRole('option', { name: /Lớp Sơ cấp 2A/ })).toBeInTheDocument()

    const combobox = within(dialog).getByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.type(combobox, '국수')
    expect(await within(dialog).findByRole('option', { name: /국수.*Mì sợi/ })).toBeInTheDocument()

    await user.keyboard('{Enter}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/decks/d1/cards/c1'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps cached classes when offline after a previous successful load', async () => {
    await seedOfflineData()
    const user = userEvent.setup()
    openApp('/study')
    await screen.findByText('study home')

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    expect(await within(dialog).findByRole('option', { name: /Lớp Sơ cấp 2A/ })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    state.classesFail = true
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    const offlineDialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    expect(await within(offlineDialog).findByRole('option', { name: /Lớp Sơ cấp 2A/ })).toBeInTheDocument()
  })

  it('toggles theme, shows light-mode label when dark under system theme, and works offline without DB', async () => {
    const user = userEvent.setup()
    document.documentElement.classList.add('dark')
    useAppearanceStore.setState({ theme: 'system' })
    openApp('/study')
    await screen.findByText('study home')

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    expect(within(dialog).getByRole('option', { name: /Đổi sang chế độ sáng/ })).toBeInTheDocument()

    const combobox = within(dialog).getByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.type(combobox, 'chế độ sáng')
    await user.keyboard('{Enter}')

    expect(useAppearanceStore.getState().theme).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('restores focus to the trigger on Escape and shows empty state with full search button when nothing matches', async () => {
    const user = userEvent.setup()
    const router = openApp('/study')
    await screen.findByText('study home')

    const trigger = screen.getByRole('button', { name: 'Tìm thẻ…' })
    await user.click(trigger)
    await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(document.activeElement).toBe(trigger))

    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    const combobox = within(dialog).getByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.type(combobox, 'kimchi')
    expect(within(dialog).getByRole('status')).toHaveTextContent('Không tìm thấy kết quả phù hợp')
    await user.click(within(dialog).getByRole('button', { name: 'Tìm “kimchi” trên trang tìm kiếm' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/search'))
  })

  it('searches synced ebooks and offers quick navigation to /ebooks when searching sách, books, or ebook', async () => {
    await seedOfflineData()
    const user = userEvent.setup()
    const router = openApp('/study')
    await screen.findByText('study home')

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    const combobox = within(dialog).getByRole('combobox', { name: 'Bảng lệnh nhanh' })

    await user.type(combobox, 'sơ cấp 1')
    const ebookOption = await within(dialog).findByRole('option', { name: /Tiếng Hàn tổng hợp · Sơ cấp 1/ })
    await user.click(ebookOption)
    await waitFor(() => expect(router.state.location.pathname).toBe('/ebooks/eb1'))

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    const dialogAgain = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    const comboboxAgain = within(dialogAgain).getByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.type(comboboxAgain, 'books')
    const quickEbooks = await within(dialogAgain).findByRole('option', { name: /Mở tủ sách giáo trình/ })
    await user.click(quickEbooks)
    await waitFor(() => expect(router.state.location.pathname).toBe('/ebooks'))
  })

  it('falls back to online ebooks when local SQLite has none and ranks ebooks before cards', async () => {
    const database = new SqliteTestDatabase(localSchemaSql())
    const now = '2026-12-13T00:00:00.000Z'
    await database.execute(
      `INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at)
       VALUES ('d1', 'learner-1', NULL, 1, 2, 'Từ vựng', NULL, 0, ?, ?)`,
      [now, now],
    )
    for (let i = 1; i <= 6; i += 1) {
      await database.execute(`INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, 'learner-1', 'd1', ?, ?)`, [`c${i}`, now, now])
      await database.execute(
        `INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at)
         VALUES (?, 'learner-1', ?, 'first', ?, ?, ?), (?, 'learner-1', ?, 'second', ?, ?, ?)`,
        [`s${i}a`, `c${i}`, `초급 ${i}`, now, now, `s${i}b`, `c${i}`, `Từ vựng Sơ cấp ${i}`, now, now],
      )
    }
    state.database = Object.assign(database, { onChangeWithCallback: () => () => {} })
    state.onlineEbooks = [
      { id: 'eb2', title: 'Tiếng Hàn tổng hợp — Sơ cấp 2', level: 'Sơ cấp 2', seriesTitle: 'Tiếng Hàn tổng hợp', chapterCount: 15 },
    ]

    const user = userEvent.setup()
    openApp('/study')
    await screen.findByText('study home')

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    const combobox = within(dialog).getByRole('combobox', { name: 'Bảng lệnh nhanh' })
    await user.type(combobox, 'Sơ cấp')

    const ebookOption = await within(dialog).findByRole('option', { name: /Tiếng Hàn tổng hợp — Sơ cấp 2/ })
    const options = within(dialog).getAllByRole('option')
    const ebookIndex = options.indexOf(ebookOption)
    const firstCardIndex = options.findIndex((option) => /Từ vựng Sơ cấp/.test(option.textContent ?? ''))
    expect(ebookIndex).toBeGreaterThanOrEqual(0)
    expect(firstCardIndex).toBeGreaterThan(ebookIndex)
  })
})
