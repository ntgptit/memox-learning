import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider, type StaticDataRouteOption } from '@tanstack/react-router'
import { screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'

import { renderWithIntl } from '../../../tests/render'
import { assertScreenContracts } from '../../../tests/ui-contracts'

import { LearnerFrame } from './learner-frame'

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'learner-1', email: 'hoa@example.com' } } } }),
  useMyPermissions: () => ({ status: 'ready', permissions: [], fresh: true }),
}))
const teaching = vi.hoisted(() => ({ canTeach: false }))
vi.mock('@/features/classes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/classes')>()),
  useTeachingAccess: () => ({ status: 'ready', canTeach: teaching.canTeach, fresh: true }),
}))
vi.mock('../providers/sync-context', () => ({
  useAppSync: () => ({ state: { status: 'idle' }, pendingChangeCount: async () => 0, signOut: async () => {} }),
}))

function openAt(path: string, staticData: StaticDataRouteOption, Page: () => ReactNode = () => <p>page body</p>) {
  const root = createRootRoute()
  const site = createRoute({
    getParentRoute: () => root,
    id: 'site',
    component: () => (
      <LearnerFrame>
        <Outlet />
      </LearnerFrame>
    ),
  })
  const page = createRoute({ getParentRoute: () => site, path, staticData, component: Page })
  const router = createRouter({ routeTree: root.addChildren([site.addChildren([page])]), history: createMemoryHistory({ initialEntries: [path] }) })
  return renderWithIntl(<RouterProvider router={router} />)
}

describe('LearnerFrame', () => {
  it('lists the same five areas in the top bar and the phone tabs, the page’s area marked current', async () => {
    const { container } = openAt('/decks/abc', { nav: 'decks' })
    await screen.findByText('page body')
    assertScreenContracts(container)
    const [topNav, tabs] = screen.getAllByRole('navigation', { name: 'Điều hướng chính' })
    expect(within(topNav!).getAllByRole('link').map((link) => link.textContent)).toEqual(['Học', 'Bộ thẻ', 'Luyện thi', 'Đọc', 'Lớp học'])
    expect(within(topNav!).getByRole('link', { name: 'Bộ thẻ' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs!).getAllByRole('link').map((link) => link.textContent)).toEqual(['Học', 'Bộ thẻ', 'Luyện thi', 'Đọc', 'Lớp học'])
    expect(within(tabs!).getByRole('link', { name: 'Bộ thẻ' })).toHaveAttribute('aria-current', 'page')
  })

  it.each([
    ['/ebooks/eb1', 'ebooks'],
    ['/stories/s1', 'stories'],
  ] as const)('marks Đọc current in the top bar on %s and opens the Read page', async (path, nav) => {
    openAt(path, { nav })
    await screen.findByText('page body')
    const [topNav] = screen.getAllByRole('navigation', { name: 'Điều hướng chính' })
    const read = within(topNav!).getByRole('link', { name: 'Đọc' })
    expect(read).toHaveAttribute('aria-current', 'page')
    expect(read).toHaveAttribute('href', '/read')
  })

  it('adds Giảng dạy to the top bar for a teacher only (hidden at 768 xl to avoid clipping), not to the five tabs', async () => {
    teaching.canTeach = true
    openAt('/teach', { nav: 'classes' })
    await screen.findByText('page body')
    const [topNav, tabs] = screen.getAllByRole('navigation', { name: 'Điều hướng chính' })
    const teachLink = within(topNav!).getByRole('link', { name: 'Giảng dạy' })
    expect(teachLink).toHaveAttribute('aria-current', 'page')
    expect(teachLink).toHaveClass('large-type:max-lg:hidden')
    expect(within(tabs!).queryByRole('link', { name: 'Giảng dạy' })).not.toBeInTheDocument()
    teaching.canTeach = false
  })

  it('leaves the areas room beside the search: the mark alone on a tablet, a narrower search box at the large text size (defect 2026-12-23-top-bar-last-tab-under-search-icon)', async () => {
    const { container } = openAt('/decks', { nav: 'decks' })
    await screen.findByText('page body')
    const home = within(container.querySelector<HTMLElement>('[data-slot="top-bar"]')!).getByRole('link', { name: 'MemoX, về trang Học' })
    expect(home).toHaveClass('min-h-11', 'min-w-11')
    expect(home.querySelector('[data-slot="logo"]')).toHaveClass('hidden', 'lg:inline-flex')
    expect(home.querySelector(':scope > [data-slot="logo-mark"]')).toHaveClass('lg:hidden')
    expect(screen.getByRole('button', { name: 'Tìm thẻ…' })).toHaveClass('w-64', 'large-type:w-56')
  })

  it('gives a page below an area a back button and its name in the phone bar', async () => {
    openAt('/stats/streak', { nav: 'streak' })
    expect(await screen.findByRole('button', { name: 'Quay lại' })).toBeInTheDocument()
    expect(screen.getByText('Chuỗi ngày học')).toBeInTheDocument()
  })

  it('writes the title a route names in the phone bar over its area page (/study/today is Hôm nay, not Học)', async () => {
    openAt('/study/today', { nav: 'home', title: 'today.title' })
    await screen.findByText('page body')
    const phoneBar = document.querySelector('[data-slot="phone-bar"]') as HTMLElement
    expect(within(phoneBar).getByText('Hôm nay', { selector: '[data-slot="phone-bar-title"]' })).toBeInTheDocument()
    expect(within(phoneBar).getByRole('button', { name: 'Quay lại' })).toBeInTheDocument()
  })

  it('writes the name a page gives once it has read its item over the route’s fixed name (S16: the deck’s name)', async () => {
    function DeckPage() {
      useFrameTitle('Món ăn Hàn Quốc')
      return <p>page body</p>
    }
    openAt('/decks/d1', { nav: 'decks' }, DeckPage)
    await screen.findByText('page body')
    const phoneBar = document.querySelector('[data-slot="phone-bar"]') as HTMLElement
    expect(await within(phoneBar).findByText('Món ăn Hàn Quốc', { selector: '[data-slot="phone-bar-title"]' })).toBeInTheDocument()
  })

  it('falls back to the route’s fixed name while the page’s name is empty (still loading)', async () => {
    function LoadingPage() {
      useFrameTitle(undefined)
      return <p>page body</p>
    }
    openAt('/study/today', { nav: 'home', title: 'today.title' }, LoadingPage)
    await screen.findByText('page body')
    const phoneBar = document.querySelector('[data-slot="phone-bar"]') as HTMLElement
    expect(within(phoneBar).getByText('Hôm nay', { selector: '[data-slot="phone-bar-title"]' })).toBeInTheDocument()
  })

  it('gives the logo on the phone bar of Học a 44 px touch target, the logo itself unchanged (SC32)', async () => {
    openAt('/study', { nav: 'home' })
    await screen.findByText('page body')
    const phoneBar = document.querySelector('[data-slot="phone-bar"]') as HTMLElement
    expect(within(phoneBar).getByRole('link', { name: 'MemoX, về trang Học' })).toHaveClass('min-h-11', 'min-w-11', 'inline-flex', 'items-center')
  })

  it('opens the Tôi page from the phone’s avatar, the desktop avatar opening its menu', async () => {
    openAt('/decks', { nav: 'decks' })
    expect(await screen.findByRole('link', { name: 'Tôi' })).toHaveAttribute('href', '/menu')
    expect(screen.getByRole('button', { name: 'Tài khoản' })).toBeInTheDocument()
  })

  it('writes the area’s name on its root page, without a back button', async () => {
    openAt('/exams', { nav: 'exams' })
    expect(await screen.findByText('Luyện thi', { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument()
  })

  it('hides the tabs on a Form page', async () => {
    openAt('/decks/new', { nav: 'decks', form: true })
    await screen.findByText('page body')
    expect(screen.getAllByRole('navigation', { name: 'Điều hướng chính' })).toHaveLength(1)
  })

  it('draws no bar on a Focus page, the page still in the main landmark', async () => {
    openAt('/decks/review', { nav: 'decks', immersive: true })
    expect(await screen.findByRole('main')).toContainElement(screen.getByText('page body'))
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Thông báo' })).not.toBeInTheDocument()
  })

  it('names the bell plainly when nothing waits', async () => {
    openAt('/study', { nav: 'home' })
    await screen.findByText('page body')
    expect(screen.getAllByRole('link', { name: 'Thông báo' }).length).toBeGreaterThan(0)
  })
})
