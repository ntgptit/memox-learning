import { createFileRoute } from '@tanstack/react-router'

import { validateTagsSearch } from '@/app/admin/table-searches'

import { TagsScreen } from '@/features/content/screens/tags-screen'

export const Route = createFileRoute('/_admin/admin/content/tags')({
  validateSearch: validateTagsSearch,
  component: TagsScreen,
})
