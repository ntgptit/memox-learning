import { createFileRoute } from '@tanstack/react-router'

import { validateLogsSearch } from '@/app/admin/table-searches'
import { LogsScreen } from '@/features/admin/screens/logs-screen'

export const Route = createFileRoute('/_admin/admin/logs')({
  validateSearch: validateLogsSearch,
  component: LogsScreen,
})
