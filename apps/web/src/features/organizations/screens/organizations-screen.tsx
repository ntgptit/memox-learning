import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import type { TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import { listOrganizationsPage } from '../data/org-admin'
import { ORGS_TABLE } from '../domain/org-table'
import { OrgOwnerDialog } from '../ui/org-owner-dialog'
import { OrganizationsView } from '../ui/organizations-view'

import { useOrgOwnerForm } from './use-org-owner-form'

const log = createLogger('admin-orgs')

async function readOrganizations(state: TableState) {
  const client = getSupabaseClient()
  if (client === null) throw new Error('no client')
  return listOrganizationsPage(client, state)
}

export function OrganizationsScreen({ onCreated }: { onCreated: (orgId: string) => void }) {
  const table = useAdminTable(ORGS_TABLE, readOrganizations, log)
  const owner = useOrgOwnerForm('create', null, onCreated)
  return (
    <OrganizationsView
      status={table.status}
      rows={table.rows}
      total={table.total}
      refreshing={table.refreshing}
      query={table.query}
      onQueryChange={table.onQueryChange}
      onClear={table.onClear}
      onRetry={table.reload}
      onCreate={owner.open}
      dialog={<OrgOwnerDialog {...owner.dialog} />}
    />
  )
}
