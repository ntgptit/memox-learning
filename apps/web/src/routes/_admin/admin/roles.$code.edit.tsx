import { createFileRoute } from '@tanstack/react-router'

import { RoleFormScreen } from '@/features/accounts/screens/role-form-screen'

function EditRolePage() {
  const { code } = Route.useParams()
  return <RoleFormScreen code={code} />
}

export const Route = createFileRoute('/_admin/admin/roles/$code/edit')({
  component: EditRolePage,
})
