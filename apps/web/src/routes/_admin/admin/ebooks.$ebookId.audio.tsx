import { createFileRoute } from '@tanstack/react-router'

import { AdminEbookAudioScreen } from '@/features/ebooks/screens/admin-ebook-audio-screen'

function AdminEbookAudioPage() {
  const { ebookId } = Route.useParams()
  return <AdminEbookAudioScreen key={ebookId} ebookId={ebookId} />
}

export const Route = createFileRoute('/_admin/admin/ebooks/$ebookId/audio')({
  component: AdminEbookAudioPage,
})
