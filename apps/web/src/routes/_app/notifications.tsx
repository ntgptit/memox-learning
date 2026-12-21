import { createFileRoute } from '@tanstack/react-router'

import { NotificationsPage } from '@/app/shell/notifications-page'

export const Route = createFileRoute('/_app/notifications')({
  staticData: { nav: 'notifications' },
  component: NotificationsPage,
})
