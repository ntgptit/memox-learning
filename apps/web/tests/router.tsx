import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import type { ReactElement } from 'react'

import type { AppLocale } from '@/l10n/messages'

import { renderWithIntl } from './render'

/**
 * Render a view that draws links (`AppLink`, the router's `Link`) inside a router of one page at `path`, with the app's Intl setup. Links build
 * their `href` from the route they name. Awaits the router's first load; a test then finds what it needs with `findBy…`.
 */
export async function renderWithRouter(ui: ReactElement, path = '/', { locale }: { locale?: AppLocale } = {}) {
  const root = createRootRoute({ component: () => ui })
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: [path] }) })
  const result = renderWithIntl(<RouterProvider router={router} />, { locale })
  await router.load()
  return { ...result, router }
}
