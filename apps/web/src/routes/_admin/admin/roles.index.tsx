import { createFileRoute } from '@tanstack/react-router'

import { validateRolesSearch } from '@/app/admin/table-searches'
import { RolesScreen } from '@/features/accounts/screens/roles-screen'

export const Route = createFileRoute('/_admin/admin/roles/')({
  validateSearch: validateRolesSearch,
  component: RolesScreen,
})
