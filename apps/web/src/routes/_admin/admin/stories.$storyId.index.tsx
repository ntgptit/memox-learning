import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { AdminStoryScreen } from '@/features/stories/screens/admin-story-screen'

function AdminStoryPage() {
  const { storyId } = Route.useParams()
  const navigate = useNavigate()
  return <AdminStoryScreen key={storyId} storyId={storyId} onDeleted={() => void navigate({ to: '/admin/stories' })} />
}

export const Route = createFileRoute('/_admin/admin/stories/$storyId/')({
  component: AdminStoryPage,
})
