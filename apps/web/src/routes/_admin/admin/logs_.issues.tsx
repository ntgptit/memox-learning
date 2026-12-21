import { createFileRoute } from '@tanstack/react-router'

import { validateLogIssuesSearch } from '@/app/admin/table-searches'
import { LogIssuesScreen } from '@/features/admin/screens/log-issues-screen'

export const Route = createFileRoute('/_admin/admin/logs_/issues')({
  staticData: { title: 'admin.logIssues.title' },
  validateSearch: validateLogIssuesSearch,
  component: LogIssuesScreen,
})
