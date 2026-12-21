import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { RootLayout } from './root-layout'

const stale = vi.hoisted(() => ({ mounted: vi.fn() }))
vi.mock('../pwa/stale-build-notice', () => ({ StaleBuildNotice: () => (stale.mounted(), null) }))

describe('RootLayout', () => {
  it('listens for a stale build under every site, signed in or not (SCR-S-STALE-BUILD; defect background-shell-components-lost-in-rewrite)', async () => {
    const root = createRootRoute({ component: RootLayout })
    const login = createRoute({ getParentRoute: () => root, path: '/login', component: () => <p>login page</p> })
    const router = createRouter({ routeTree: root.addChildren([login]), history: createMemoryHistory({ initialEntries: ['/login'] }) })
    renderWithIntl(<RouterProvider router={router} />)
    expect(await screen.findByText('login page')).toBeInTheDocument()
    expect(stale.mounted).toHaveBeenCalled()
  })
})
