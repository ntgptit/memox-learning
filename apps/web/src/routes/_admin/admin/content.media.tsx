import { createFileRoute } from '@tanstack/react-router'

import { validateMediaSearch } from '@/app/admin/table-searches'

import { MediaScreen } from '@/features/media/screens/media-screen'

export const Route = createFileRoute('/_admin/admin/content/media')({
  validateSearch: validateMediaSearch,
  component: MediaScreen,
})
