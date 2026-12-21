import { createFileRoute } from '@tanstack/react-router'

import { DashboardScreen } from '@/features/admin/screens/dashboard-screen'

export const Route = createFileRoute('/_admin/admin/')({
  component: DashboardScreen,
})
