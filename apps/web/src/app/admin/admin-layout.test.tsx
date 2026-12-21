import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'
import { permissionsOf } from '../../../tests/system-role-permissions'
import { routeTree } from '../routeTree.gen'

const session = vi.hoisted(() => ({ auth: { status: 'signedOut' } as { status: string; session?: unknown }, access: 'denied' as string, permissions: [] as string[] }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: session.auth }),
  useMyPermissions: () => ({ status: 'ready', permissions: session.permissions, fresh: true }),
}))
vi.mock('@/features/admin', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/admin')>()),
  useAdminAccess: () => session.access,
}))

async function openAt(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] })
  const router = createRouter({ routeTree, history })
  await router.load()
  renderWithIntl(<RouterProvider router={router} />)
  return history
}

describe('AdminLayout in the real route tree', () => {
  beforeEach(() => {
    session.auth = { status: 'signedOut' }
    session.access = 'denied'
    session.permissions = []
  })

  it('sends a signed-out visitor to the sign-in page with the admin page to come back to', async () => {
    const history = await openAt('/admin/users')
    await waitFor(() => expect(history.location.pathname).toBe('/login'))
    expect(history.location.search).toBe('?next=%2Fadmin%2Fusers')
  })

  it('sends a signed-in user without the admin role to the learner site', async () => {
    session.auth = { status: 'signedIn' }
    const history = await openAt('/admin/users')
    await waitFor(() => expect(history.location.pathname).not.toMatch(/^\/admin/))
  })

  it('frames an admin page with the side menu of the pages the roles may see, the current one marked', async () => {
    session.auth = { status: 'signedIn', session: { user: { id: 'admin-1', email: 'admin@example.com' } } }
    session.access = 'granted'
    session.permissions = permissionsOf('admin')
    await openAt('/admin/users')
    const menu = await screen.findByRole('navigation', { name: 'Điều hướng bên' })
    expect(within(menu).getByRole('link', { name: 'Người dùng' })).toHaveAttribute('data-active')
    expect(within(menu).getByRole('link', { name: 'Gói Premium' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('opens an editor, who may not see the overview, on the first admin page the role may see', { timeout: 15_000 }, async () => {
    session.auth = { status: 'signedIn', session: { user: { id: 'editor-1', email: 'editor@example.com' } } }
    session.access = 'granted'
    session.permissions = permissionsOf('editor')
    const history = await openAt('/admin')
    await waitFor(() => expect(history.location.pathname).toBe('/admin/content/tags'))
    const menu = await screen.findByRole('navigation', { name: 'Điều hướng bên' })
    expect(within(menu).queryByRole('link', { name: 'Tổng quan' })).not.toBeInTheDocument()
  })

  it('marks only the current page with aria-current: the dashboard is not current below it (its exact flag)', async () => {
    session.auth = { status: 'signedIn', session: { user: { id: 'admin-1', email: 'admin@example.com' } } }
    session.access = 'granted'
    session.permissions = permissionsOf('admin')
    await openAt('/admin/users')
    const menu = await screen.findByRole('navigation', { name: 'Điều hướng bên' })
    expect(within(menu).getByRole('link', { name: 'Người dùng' })).toHaveAttribute('aria-current', 'page')
    expect(within(menu).getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Quản trị' })).not.toHaveAttribute('aria-current')
  })

  it('puts the skip link to the main region first (ACT-C-SHELL-SKIP)', async () => {
    session.auth = { status: 'signedIn', session: { user: { id: 'admin-1', email: 'admin@example.com' } } }
    session.access = 'granted'
    session.permissions = permissionsOf('admin')
    await openAt('/admin/users')
    await screen.findByRole('navigation', { name: 'Điều hướng bên' })
    const links = screen.getAllByRole('link')
    expect(links[0]).toHaveAccessibleName('Bỏ qua, tới nội dung chính')
    expect(links[0]).toHaveAttribute('href', '#main-content')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  })

  it('gives a Focus page (a trial being taken) the whole screen, without the side menu (SCR-A-TRIAL-ATTEMPT, 24.2o)', { timeout: 15_000 }, async () => {
    session.auth = { status: 'signedIn', session: { user: { id: 'admin-1', email: 'admin@example.com' } } }
    session.access = 'granted'
    session.permissions = permissionsOf('admin')
    await openAt('/admin/exams/e1/trials/a1')
    expect(await screen.findByRole('main')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Điều hướng bên' })).toBeNull()
  })
})
