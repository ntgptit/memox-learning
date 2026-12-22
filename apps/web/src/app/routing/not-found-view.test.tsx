import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../tests/render'
import { assertScreenContracts } from '../../../tests/ui-contracts'

import { NotFoundView } from './not-found-view'

function routerAt(path: string) {
  const root = createRootRoute({ notFoundComponent: NotFoundView })
  const home = createRoute({ getParentRoute: () => root, path: '/', component: () => <p>home</p> })
  return createRouter({ routeTree: root.addChildren([home]), history: createMemoryHistory({ initialEntries: [path] }) })
}

describe('NotFoundView', () => {
  it('ST-S-NOT-FOUND-DEFAULT: an unknown address shows the message as the page heading, in its own main landmark', async () => {
    const { container } = renderWithIntl(<RouterProvider router={routerAt('/no-such-page')} />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang này' })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByRole('main')).toHaveAttribute('data-state', 'not-found')
    expect(screen.getByText('Đường dẫn có thể đã cũ hoặc gõ nhầm. Về trang chủ để học tiếp.')).toBeInTheDocument()
  })

  it('ACT-S-NOT-FOUND-HOME: one link, to the home page', async () => {
    renderWithIntl(<RouterProvider router={routerAt('/no-such-page')} />)
    const links = await screen.findAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAccessibleName('Về trang chủ')
    expect(links[0]).toHaveAttribute('href', '/')
  })
})
