import { createFileRoute } from '@tanstack/react-router'

import { SettingsScreen } from '@/features/admin/screens/settings-screen'

export const Route = createFileRoute('/_admin/admin/settings')({
  component: SettingsScreen,
})
