import { createFileRoute } from '@tanstack/react-router'

import { validateSourcesSearch } from '@/app/admin/table-searches'

import { SourcesScreen } from '@/features/content/screens/sources-screen'

export const Route = createFileRoute('/_admin/admin/content/sources')({
  validateSearch: validateSourcesSearch,
  component: SourcesScreen,
})
