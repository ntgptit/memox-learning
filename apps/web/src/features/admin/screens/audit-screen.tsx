import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import type { TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import { readAuditLogsPage, type AuditLogRow } from '../data/audit-log-reader'
import { AUDIT_TABLE } from '../domain/audit-log-filter'
import { AuditView } from '../ui/audit-view'

const log = createLogger('admin-audit')

async function readAudit(state: TableState) {
  const client = getSupabaseClient()
  if (client === null) throw new Error('no client')
  return readAuditLogsPage(client, state, new Date())
}

export function AuditScreen() {
  const table = useAdminTable(AUDIT_TABLE, readAudit, log)
  const [viewing, setViewing] = useState<AuditLogRow | null>(null)
  return (
    <AuditView
      status={table.status}
      rows={table.rows}
      total={table.total}
      refreshing={table.refreshing}
      query={table.query}
      onQueryChange={table.onQueryChange}
      onClear={table.onClear}
      onRetry={table.reload}
      viewing={viewing}
      onView={setViewing}
    />
  )
}
