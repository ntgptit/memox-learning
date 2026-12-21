import { useCallback, useMemo, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useTablePage } from '@/shared/hooks/use-table-page'
import { useTableUrlState } from '@/shared/hooks/use-table-url-state'
import { withTableChange, type TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import { clientLogHistogramFilterOf, readClientLogAccountsPage, readClientLogsPage, type ClientLogRow } from '../data/client-log-reader'
import { LOG_ACCOUNTS_TABLE, LOG_ENTRIES_TABLE, logScopeOf } from '../domain/log-table'
import { useClientLogAccount, useClientLogsHistogram } from '../hooks/use-client-logs'
import { LogAccountsView, LogEntriesView } from '../ui/logs-view'

const log = createLogger('admin-logs')

function clientOrThrow() {
  const client = getSupabaseClient()
  if (client === null) throw new Error('no client')
  return client
}
const readAccounts = (state: TableState) => readClientLogAccountsPage(clientOrThrow(), state, new Date())
const readEntries = (state: TableState) => readClientLogsPage(clientOrThrow(), state, new Date())

function useReload() {
  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])
  return { reloadKey, reload }
}

const ALL_ACCOUNTS_HISTOGRAM_FILTER = { ownerId: null, device: null, appVersion: null } as const

function AccountsMode() {
  const table = useAdminTable(LOG_ACCOUNTS_TABLE, readAccounts, log)
  const { state: histogram, reload: reloadHistogram } = useClientLogsHistogram(ALL_ACCOUNTS_HISTOGRAM_FILTER)
  return (
    <LogAccountsView
      status={table.status}
      rows={table.rows}
      total={table.total}
      refreshing={table.refreshing}
      query={table.query}
      onQueryChange={table.onQueryChange}
      onClear={table.onClear}
      onRetry={() => {
        table.reload()
        reloadHistogram()
      }}
      histogram={histogram.status === 'ready' ? histogram.value : null}
    />
  )
}

function EntriesMode({ query, setState }: { query: TableState; setState: (next: TableState) => void }) {
  const online = useOnlineStatus()
  const owner = query.filters.owner ?? ''
  const { reloadKey, reload } = useReload()
  const page = useTablePage(readEntries, query, reloadKey, log)
  const level = query.filters.level
  const period = query.filters.period
  const scope = useMemo(() => logScopeOf({ filters: { ...(level === undefined ? {} : { level }), ...(period === undefined ? {} : { period }) } }), [level, period])
  const { state: account, reload: reloadAccount } = useClientLogAccount(owner, scope)
  const device = query.filters.device
  const version = query.filters.version
  const histogramFilter = useMemo(
    () => clientLogHistogramFilterOf({ filters: { owner, ...(device === undefined ? {} : { device }), ...(version === undefined ? {} : { version }) } }),
    [device, owner, version],
  )
  const { state: histogram, reload: reloadHistogram } = useClientLogsHistogram(histogramFilter)
  const [viewing, setViewing] = useState<ClientLogRow | null>(null)
  const change = (next: Partial<TableState>) => setState(withTableChange(query, next))
  return (
    <LogEntriesView
      status={page.status === 'error' ? (online ? 'error' : 'offline') : page.status}
      rows={page.status === 'ready' ? page.rows : []}
      total={page.status === 'ready' ? page.total : 0}
      refreshing={page.status === 'ready' && page.refreshing}
      query={query}
      onQueryChange={change}
      onClear={() => change({ filters: { owner } })}
      onRetry={() => {
        reload()
        reloadAccount()
        reloadHistogram()
      }}
      account={account.status === 'ready' ? account.value : null}
      histogram={histogram.status === 'ready' ? histogram.value : null}
      viewing={viewing}
      onView={setViewing}
      onOnlyVersion={(nextVersion) => {
        setViewing(null)
        change({ filters: { ...query.filters, version: nextVersion } })
      }}
    />
  )
}

export function LogsScreen() {
  const { state: query, setState } = useTableUrlState(LOG_ENTRIES_TABLE)
  return query.filters.owner === undefined ? <AccountsMode /> : <EntriesMode key={query.filters.owner} query={query} setState={setState} />
}
