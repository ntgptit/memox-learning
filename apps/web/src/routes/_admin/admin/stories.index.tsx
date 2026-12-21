import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { validateStoriesSearch } from '@/app/admin/table-searches'
import { AdminStoriesScreen } from '@/features/stories/screens/admin-stories-screen'

function AdminStoriesPage() {
  const navigate = useNavigate()
  return <AdminStoriesScreen onOpen={(storyId) => void navigate({ to: '/admin/stories/$storyId', params: { storyId } })} />
}

export const Route = createFileRoute('/_admin/admin/stories/')({
  validateSearch: validateStoriesSearch,
  component: AdminStoriesPage,
})
