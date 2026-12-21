import { createRootRoute } from '@tanstack/react-router'

import { RootLayout } from '@/app/layout/root-layout'
import { NotFoundView } from '@/app/routing/not-found-view'

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundView,
})
