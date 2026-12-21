import { useCallback, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useTablePage } from '@/shared/hooks/use-table-page'
import { useTableUrlState } from '@/shared/hooks/use-table-url-state'
import { withTableChange, type TablePage, type TableSpec, type TableState } from '@/shared/lib/table-state'
import type { Logger } from '@/shared/logging/logger'

export function useAdminTable<Row>(spec: TableSpec, read: (state: TableState) => Promise<TablePage<Row>>, log: Logger) {
  const online = useOnlineStatus()
  const { state: query, setState } = useTableUrlState(spec)
  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])
  const page = useTablePage(read, query, reloadKey, log)
  return {
    query,
    status: page.status === 'error' ? (online ? 'error' : 'offline') : page.status,
    rows: page.status === 'ready' ? page.rows : [],
    total: page.status === 'ready' ? page.total : 0,
    refreshing: page.status === 'ready' && page.refreshing,
    onQueryChange: (change: Partial<TableState>) => setState(withTableChange(query, change)),
    onClear: () => setState(withTableChange(query, { search: '', filters: {} })),
    reload,
  } as const
}
