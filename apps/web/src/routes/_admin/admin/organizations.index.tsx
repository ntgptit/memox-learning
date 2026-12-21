import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { validateOrgsSearch } from '@/app/admin/table-searches'
import { OrganizationsScreen } from '@/features/organizations/screens/organizations-screen'

function OrganizationsPage() {
  const navigate = useNavigate()
  return <OrganizationsScreen onCreated={(orgId) => void navigate({ to: '/admin/organizations/$orgId', params: { orgId } })} />
}

export const Route = createFileRoute('/_admin/admin/organizations/')({
  validateSearch: validateOrgsSearch,
  component: OrganizationsPage,
})
