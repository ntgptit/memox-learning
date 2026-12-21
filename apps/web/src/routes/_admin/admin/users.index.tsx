import { createFileRoute } from '@tanstack/react-router'

import { validateUsersSearch } from '@/app/admin/table-searches'
import { UsersScreen } from '@/features/accounts/screens/users-screen'

export const Route = createFileRoute('/_admin/admin/users/')({
  validateSearch: validateUsersSearch,
  component: UsersScreen,
})
