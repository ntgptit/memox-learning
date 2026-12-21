import { createFileRoute } from '@tanstack/react-router'

import { AdminEbookChapterScreen } from '@/features/ebooks/screens/admin-ebook-chapter-screen'

function AdminEbookChapterPage() {
  const { ebookId, chapterId } = Route.useParams()
  return <AdminEbookChapterScreen key={chapterId} ebookId={ebookId} chapterId={chapterId} />
}

export const Route = createFileRoute('/_admin/admin/ebooks/$ebookId/chapters/$chapterId')({
  component: AdminEbookChapterPage,
})
