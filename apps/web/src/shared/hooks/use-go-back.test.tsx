import { createMemoryHistory, createRootRoute, createRoute, createRouter, Link, Outlet, RouterProvider } from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { useGoBack } from './use-go-back'

function renderApp(initialPath: string) {
  const root = createRootRoute({ component: Outlet })
  const menu = createRoute({
    getParentRoute: () => root,
    path: '/menu',
    component: () => (
      <main>
        <h1>Menu</h1>
        <Link to="/settings/$group" params={{ group: 'account' }}>Tài khoản</Link>
      </main>
    ),
  })
  const settings = createRoute({
    getParentRoute: () => root,
    path: '/settings',
    component: () => (
      <main>
        <h1>Cài đặt</h1>
        <Link to="/settings/$group" params={{ group: 'account' }}>Tài khoản</Link>
      </main>
    ),
  })
  const account = createRoute({
    getParentRoute: () => root,
    path: '/settings/$group',
    component: function Account() {
      const goBack = useGoBack()
      return (
        <main>
          <h1>Tài khoản</h1>
          <button type="button" onClick={() => goBack({ to: '/settings' })}>Quay lại</button>
        </main>
      )
    },
  })
  const router = createRouter({ routeTree: root.addChildren([menu, settings, account]), history: createMemoryHistory({ initialEntries: [initialPath] }) })
  render(<RouterProvider router={router} />)
  return router
}

describe('useGoBack', () => {
  it('returns to the screen the learner came from: Menu → Account → Back is the Menu (the reported bug)', async () => {
    const user = userEvent.setup()
    renderApp('/menu')
    await user.click(await screen.findByRole('link', { name: 'Tài khoản' }))
    await user.click(await screen.findByRole('button', { name: 'Quay lại' }))
    expect(await screen.findByRole('heading', { name: 'Menu' })).toBeInTheDocument()
  })

  it('also returns to Settings when Account was opened from Settings', async () => {
    const user = userEvent.setup()
    renderApp('/settings')
    await user.click(await screen.findByRole('link', { name: 'Tài khoản' }))
    await user.click(await screen.findByRole('button', { name: 'Quay lại' }))
    expect(await screen.findByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument()
  })

  it('goes to the fallback when the page was opened on its own (a link, a reload)', async () => {
    const user = userEvent.setup()
    const router = renderApp('/settings/account')
    await user.click(await screen.findByRole('button', { name: 'Quay lại' }))
    expect(await screen.findByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/settings')
  })
})
