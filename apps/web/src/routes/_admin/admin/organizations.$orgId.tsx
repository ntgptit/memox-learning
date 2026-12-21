import { createFileRoute } from '@tanstack/react-router'

import { OrganizationScreen } from '@/features/organizations/screens/organization-screen'

function OrganizationPage() {
  const { orgId } = Route.useParams()
  return <OrganizationScreen orgId={orgId} />
}

export const Route = createFileRoute('/_admin/admin/organizations/$orgId')({
  component: OrganizationPage,
})
