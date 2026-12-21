import { createFileRoute } from '@tanstack/react-router'

import { ContentIndexRedirect } from '@/app/admin/content-index-redirect'

export const Route = createFileRoute('/_admin/admin/content/')({
  component: ContentIndexRedirect,
})
