import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { AppLink } from './app-link'

describe('AppLink', () => {
  it('draws an anchor to the route with its params, search and class', async () => {
    const root = createRootRoute({
      component: () => (
        <AppLink to={'/items/$id' as never} params={{ id: 'a b' } as never} search={{ q: 1 } as never} className="pill" aria-current="page">
          Item
        </AppLink>
      ),
    })
    const item = createRoute({ getParentRoute: () => root, path: '/items/$id' })
    const router = createRouter({ routeTree: root.addChildren([item]), history: createMemoryHistory({ initialEntries: ['/'] }) })
    renderWithIntl(<RouterProvider router={router} />)
    const link = await screen.findByRole('link', { name: 'Item' })
    expect(link).toHaveAttribute('href', '/items/a%20b?q=1')
    expect(link).toHaveClass('pill')
    expect(link).toHaveAttribute('aria-current', 'page')
  })
})
