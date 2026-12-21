import { createFileRoute } from '@tanstack/react-router'

import { AdminChapterScreen } from '@/features/stories/screens/admin-chapter-screen'

function AdminChapterPage() {
  const { storyId, chapterId } = Route.useParams()
  return <AdminChapterScreen key={chapterId} storyId={storyId} chapterId={chapterId} />
}

export const Route = createFileRoute('/_admin/admin/stories/$storyId/chapters/$chapterId')({
  component: AdminChapterPage,
})
