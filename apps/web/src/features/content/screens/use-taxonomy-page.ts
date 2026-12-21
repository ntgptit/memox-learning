import { useState } from 'react'

import { useAdminTable } from '@/shared/hooks/use-admin-table'
import type { TablePage, TableSpec, TableState } from '@/shared/lib/table-state'
import type { Logger } from '@/shared/logging/logger'

import { useContentRun } from '../hooks/use-content-run'

export type TaxonomyDialog<Row> = { kind: 'create' } | { kind: 'view' | 'edit' | 'archive'; row: Row } | null

export function useTaxonomyPage<Row>(spec: TableSpec, read: (state: TableState) => Promise<TablePage<Row>>, log: Logger, failed: (error: unknown) => string) {
  const table = useAdminTable(spec, read, log)
  const [dialog, setDialog] = useState<TaxonomyDialog<Row>>(null)
  const { busy, run } = useContentRun(table.reload, failed)
  const close = () => setDialog(null)
  return {
    table,
    dialog,
    busy,
    close,
    run,
    handlers: {
      onAdd: () => setDialog({ kind: 'create' }),
      onView: (row: Row) => setDialog({ kind: 'view', row }),
      onEdit: (row: Row) => setDialog({ kind: 'edit', row }),
      onArchive: (row: Row) => setDialog({ kind: 'archive', row }),
    },
  }
}
