import { createFileRoute } from '@tanstack/react-router'

import { validateAuditSearch } from '@/app/admin/table-searches'
import { AuditScreen } from '@/features/admin/screens/audit-screen'

export const Route = createFileRoute('/_admin/admin/audit')({
  validateSearch: validateAuditSearch,
  component: AuditScreen,
})
