import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider, type StaticDataRouteOption } from '@tanstack/react-router'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { visibleNavPages } from '@/features/admin'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useAppearanceStore } from '@/shared/stores/appearance-store'

import { renderWithIntl } from '../../../tests/render'
import { assertScreenContracts } from '../../../tests/ui-contracts'
import { permissionsOf } from '../../../tests/system-role-permissions'

import { AdminFrame } from './admin-frame'

const navBadges = vi.hoisted(() => ({
  counts: { supportWaiting: 4, commentsReported: 2, examReportsOpen: 1, deviceErrors24h: 0 },
}))

vi.mock('@/features/admin', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/admin')>()),
  useAdminNavBadges: () => ({ counts: navBadges.counts, refresh: vi.fn() }),
}))

function openAt(path: string, staticData: StaticDataRouteOption = {}, Page: () => ReactNode = () => <p>page body</p>, otherPaths: readonly string[] = [], permissions: readonly string[] = permissionsOf('admin')) {
  const root = createRootRoute()
  const site = createRoute({
    getParentRoute: () => root,
    id: 'site',
    component: () => (
      <AdminFrame pages={visibleNavPages(permissions)}>
        <Outlet />
      </AdminFrame>
    ),
  })
  const page = createRoute({ getParentRoute: () => site, path, staticData, component: Page })
  const others = otherPaths.map((other) => createRoute({ getParentRoute: () => site, path: other, component: () => <p>other page</p> }))
  const router = createRouter({ routeTree: root.addChildren([site.addChildren([page, ...others])]), history: createMemoryHistory({ initialEntries: [path] }) })
  renderWithIntl(<RouterProvider router={router} />)
  return router
}

async function barTitle() {
  await screen.findByText('page body')
  return document.querySelector('[data-slot="sidebar-inset"] > header p')?.textContent
}

describe('AdminFrame phone bar name (ST-A-SHELL-PHONE-BAR)', () => {
  it('names the menu page on a menu page', async () => {
    openAt('/admin/users')
    expect(await barTitle()).toBe('Người dùng')
  })

  it('names the route’s own page below a menu page (Duyệt đề), not the menu page', async () => {
    openAt('/admin/exams/e1/review', { title: 'exam.authoring.reviewPageTitle' })
    expect(await barTitle()).toBe('Duyệt đề')
  })

  it('names the item once its page has read it, over the menu page', async () => {
    function UserPage() {
      useFrameTitle('Nguyễn Thị Lan')
      return <p>page body</p>
    }
    openAt('/admin/users/u1', {}, UserPage)
    expect(await barTitle()).toBe('Nguyễn Thị Lan')
  })
})

describe('AdminFrame phone menu (ST-A-SHELL-PHONE-DRAWER, UI-A-004)', () => {
  const matchMedia = window.matchMedia
  beforeEach(() => {
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(width < 48rem)' })
  })
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('closes the menu sheet once a page is chosen in it', async () => {
    const user = userEvent.setup()
    openAt('/admin', {}, () => <p>page body</p>, ['/admin/users'])
    await screen.findByText('page body')
    await user.click(screen.getByRole('button', { name: 'Mở menu quản trị' }))
    const menu = await screen.findByRole('dialog')
    await user.click(await within(menu).findByRole('link', { name: 'Người dùng' }))
    expect(await screen.findByText('other page')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('closes the menu sheet when the logo takes the admin home', async () => {
    const user = userEvent.setup()
    openAt('/admin/users', {}, () => <p>page body</p>, ['/admin'])
    await screen.findByText('page body')
    await user.click(screen.getByRole('button', { name: 'Mở menu quản trị' }))
    const menu = await screen.findByRole('dialog')
    await user.click(within(menu).getByRole('link', { name: 'Quản trị' }))
    expect(await screen.findByText('other page')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('AdminFrame Studio tiers, badges, breadcrumbs and quick create (ADM-100)', () => {
  it('groups navigation into the three frequency tiers with live badge counts', async () => {
    openAt('/admin/users')
    await screen.findByText('page body')
    const nav = screen.getByRole('navigation', { name: 'Điều hướng bên' })
    expect(within(nav).getByText('Điều hành hàng ngày')).toBeInTheDocument()
    expect(within(nav).getByText('Sản xuất nội dung')).toBeInTheDocument()
    expect(within(nav).getByText('Người dùng & Hệ thống')).toBeInTheDocument()
    expect(within(nav).getByText('4')).toBeInTheDocument()
    expect(within(nav).getByText('2')).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Người dùng' })).toHaveAttribute('data-active')
  })

  it('renders dynamic breadcrumbs and opens the quick create menu', async () => {
    const user = userEvent.setup()
    const router = openAt('/admin/users/u1', {}, () => {
      useFrameTitle('Nguyễn Thị Lan')
      return <p>page body</p>
    }, ['/admin/exams'])
    await screen.findByText('page body')
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn trang quản trị' })
    expect(within(breadcrumb).getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument()
    expect(within(breadcrumb).getByRole('link', { name: 'Người dùng' })).toBeInTheDocument()
    expect(within(breadcrumb).getByText('Nguyễn Thị Lan')).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('button', { name: 'Tạo nhanh' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Đề thi TOPIK mới' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/exams'))
  })

  it('shows only tiers containing pages permitted for an editor', async () => {
    openAt('/admin/content/tags', {}, () => <p>page body</p>, [], permissionsOf('editor'))
    await screen.findByText('page body')
    const nav = screen.getByRole('navigation', { name: 'Điều hướng bên' })
    expect(within(nav).getByText('Sản xuất nội dung')).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /^Đề thi/ })).toBeInTheDocument()
    expect(within(nav).queryByText('Người dùng & Hệ thống')).not.toBeInTheDocument()
  })

  it('marks the desktop sidebar and sticky header with the view-transition shell slots and keeps them mounted across menu navigation', async () => {
    const user = userEvent.setup()
    openAt('/admin', {}, () => <p>page body</p>, ['/admin/users'])
    await screen.findByText('page body')
    const sidebar = document.querySelector('[data-slot="sidebar-container"]')
    const header = document.querySelector('[data-slot="admin-header"]')
    expect(sidebar).not.toBeNull()
    expect(header).not.toBeNull()
    const nav = screen.getByRole('navigation', { name: 'Điều hướng bên' })
    await user.click(within(nav).getByRole('link', { name: 'Người dùng' }))
    expect(await screen.findByText('other page')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="sidebar-container"]')).toBe(sidebar)
    expect(document.querySelector('[data-slot="admin-header"]')).toBe(header)
  })
})

describe('AdminFrame command palette (ST-A-SHELL-COMMAND-PALETTE, ACT-A-SHELL-COMMAND-PALETTE)', () => {
  beforeEach(() => {
    useAppearanceStore.setState({ theme: 'light' })
  })

  it('opens on Cmd+K / Ctrl+K, filters admin pages, supports entity search jumps, and toggles theme', async () => {
    const user = userEvent.setup()
    const router = openAt('/admin', {}, () => <p>page body</p>, ['/admin/users', '/admin/exams', '/study'])
    await screen.findByText('page body')

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    assertScreenContracts(dialog)
    const combobox = within(dialog).getByRole('combobox', { name: 'Bảng lệnh nhanh' })

    await user.type(combobox, 'Người dùng')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/users'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Tìm trang, lệnh/ }))
    const dialogAgain = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    await user.type(within(dialogAgain).getByRole('combobox'), 'hoa@example.com')
    await user.click(within(dialogAgain).getByRole('option', { name: /Tìm người dùng “hoa@example.com”/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/users'))

    await user.click(screen.getByRole('button', { name: /Tìm trang, lệnh/ }))
    const themeDialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    await user.type(within(themeDialog).getByRole('combobox'), 'chế độ tối')
    await user.keyboard('{Enter}')
    expect(useAppearanceStore.getState().theme).toBe('dark')
  })

  it('closes on Escape restoring focus to trigger and switches to the learner site', async () => {
    const user = userEvent.setup()
    const router = openAt('/admin', {}, () => <p>page body</p>, ['/study'])
    await screen.findByText('page body')

    const trigger = screen.getByRole('button', { name: /Tìm trang, lệnh/ })
    await user.click(trigger)
    await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(document.activeElement).toBe(trigger))

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', metaKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Bảng lệnh nhanh' })
    await user.click(within(dialog).getByRole('option', { name: /Chuyển sang khu Học/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/study'))
  })
})
