import { createFileRoute } from '@tanstack/react-router'

import { RoleFormScreen } from '@/features/accounts/screens/role-form-screen'

function NewRolePage() {
  return <RoleFormScreen code={null} />
}

export const Route = createFileRoute('/_admin/admin/roles/new')({
  component: NewRolePage,
})
