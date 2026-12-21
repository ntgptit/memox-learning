import { createFileRoute } from '@tanstack/react-router'

import { HomeRedirect } from '@/app/routing/home-redirect'

export const Route = createFileRoute('/')({
  component: HomeRedirect,
})
