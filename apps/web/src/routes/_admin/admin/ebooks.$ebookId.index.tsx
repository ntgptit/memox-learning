import { createFileRoute } from '@tanstack/react-router'

import { AdminEbookDetailScreen } from '@/features/ebooks/screens/admin-ebook-detail-screen'

function AdminEbookDetailPage() {
  const { ebookId } = Route.useParams()
  return <AdminEbookDetailScreen key={ebookId} ebookId={ebookId} />
}

export const Route = createFileRoute('/_admin/admin/ebooks/$ebookId/')({
  component: AdminEbookDetailPage,
})
