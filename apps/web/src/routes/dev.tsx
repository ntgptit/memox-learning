import { createFileRoute } from '@tanstack/react-router'

import { ShowcasePage } from '@/app/dev/showcase-page'

export const Route = createFileRoute('/dev')({
  component: ShowcasePage,
})
