import { createFileRoute } from '@tanstack/react-router'

import { AdminEbooksScreen } from '@/features/ebooks/screens/admin-ebooks-screen'

export const Route = createFileRoute('/_admin/admin/ebooks/')({
  component: AdminEbooksScreen,
})
