import { ArrowLeftIcon, ChevronRightIcon, EyeIcon, ListTreeIcon, RotateCcwIcon, WifiOffIcon, XIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { useTableRowNavigation } from '@/shared/hooks/use-table-row-navigation'
import type { TableState } from '@/shared/lib/table-state'
import { cn } from '@/shared/lib/utils'
import {
  ActionGroup,
  AdminPageShell,
  AppLink,
  DataTable,
  DataTableFilter,
  DataTablePager,
  DataTableSearch,
  DataTableSort,
  DataTableToolbar,
  type DataTableColumn,
  type DataTableStatus,
} from '@/shared/ui'

import type { ClientLogAccount, ClientLogRow } from '../data/client-log-reader'
import { deviceLabel } from '../domain/client-log-device'
import type { ClientLogLevel } from '../domain/client-log-filter'
import { LOG_ACCOUNTS_TABLE, LOG_LEVEL_FILTER_VALUES, LOG_PERIOD_FILTER_VALUES, logHourOf } from '../domain/log-table'
import type { LogsHistogram } from '../domain/logs-histogram'

import { LogEntryDetailsDialog } from './log-entry-details-dialog'
import { LogsHistogramStrip } from './logs-histogram-strip'

interface TableProps<Row> {
  status: DataTableStatus
  rows: readonly Row[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
}

const LEVEL_BADGE: Readonly<Record<ClientLogLevel, 'destructive' | 'secondary' | 'outline'>> = { error: 'destructive', warn: 'secondary', info: 'outline' }

function useWhen() {
  const { formatDate } = useIntl()
  return (at: string) => formatDate(at, { hour: '2-digit', minute: '2-digit', second: '2-digit', day: 'numeric', month: 'numeric' })
}

function ScopeFilters({ query, onQueryChange }: Pick<TableProps<unknown>, 'query' | 'onQueryChange'>) {
  const t = useT()
  const setFilter = (id: string, value: string | null) => {
    const filters = { ...query.filters }
    if (value === null) delete filters[id]
    else filters[id] = value
    onQueryChange({ filters })
  }
  const levelItems = [{ value: null, label: t('admin.logs.levels.problems') }, ...LOG_LEVEL_FILTER_VALUES.map((value) => ({ value, label: t(value === 'every' ? 'admin.logs.levels.all' : 'admin.logs.levels.error') }))]
  const periodItems = [{ value: null, label: t('admin.logs.periods.24h') }, ...LOG_PERIOD_FILTER_VALUES.map((value) => ({ value, label: t(`admin.logs.periods.${value}`) }))]
  return (
    <>
      <DataTableFilter label={t('admin.logs.levelFilter')} value={query.filters.level ?? null} items={levelItems} onChange={(value) => setFilter('level', value)} />
      <DataTableFilter label={t('admin.logs.periodFilter')} value={query.filters.period ?? null} items={periodItems} onChange={(value) => setFilter('period', value)} />
    </>
  )
}

function Header({ title, subtitle, onRefresh, titleOnPhone = false }: { title: string; subtitle: string; onRefresh: () => void; titleOnPhone?: boolean }) {
  const t = useT()
  return (
    <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className={cn('text-balance break-all type-title text-foreground md:max-lg:type-heading', !titleOnPhone && 'max-md:sr-only')}>{title}</h1>
        <p className="text-pretty type-meta text-muted-foreground">{subtitle}</p>
      </div>
      <Button variant="outline" onClick={onRefresh}>
        <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.logs.refresh')}
      </Button>
    </header>
  )
}

export interface LogAccountsViewProps extends TableProps<ClientLogAccount> {
  histogram: LogsHistogram | null
}

export function LogAccountsView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, histogram }: LogAccountsViewProps) {
  const t = useT()
  const when = useWhen()
  const devices = (row: ClientLogAccount) => row.devices.map((key) => deviceLabel(t, key)).join(', ')
  const columns: DataTableColumn<ClientLogAccount>[] = [
    {
      id: 'email',
      header: t('admin.users.email'),
      sortKey: 'email',
      cell: (row) => (
        <AppLink to="/admin/logs" search={{ owner: row.id }} className="w-fit rounded-md type-label whitespace-nowrap text-foreground underline-offset-4 hover:underline">
          {row.email}
        </AppLink>
      ),
    },
    { id: 'devices', header: t('admin.logs.deviceFilter'), minWidth: 'xl', cell: (row) => <span className="text-muted-foreground">{devices(row)}</span> },
    { id: 'entries', header: t('admin.logs.entriesHeading'), sortKey: 'entries', align: 'end', cell: (row) => row.entries },
    { id: 'last', header: t('admin.logs.lastHeading'), sortKey: 'last', cell: (row) => <span className="tabular-nums">{when(row.lastReceivedAt)}</span> },
  ]
  const sorted = query.sort.key !== LOG_ACCOUNTS_TABLE.defaultSort.key || query.sort.dir !== LOG_ACCOUNTS_TABLE.defaultSort.dir
  return (
    <AdminPageShell measure="wide" density="compact">
      <Header title={t('admin.logs.title')} subtitle={t('admin.logs.subtitle')} onRefresh={onRetry} />
      <AppLink to="/admin/logs/issues" className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}>
        <ListTreeIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.logIssues.open')}
      </AppLink>
      {status === 'ready' && rows.length > 0 && histogram !== null ? (
        <LogsHistogramStrip histogram={histogram} />
      ) : null}
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.logs.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={query.search !== '' || Object.keys(query.filters).length > 0 ? onClear : undefined}
      >
        <ScopeFilters query={query} onQueryChange={onQueryChange} />
        <DataTableSort
          columns={columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))}
          sort={query.sort}
          onSortChange={(sort) => onQueryChange({ sort })}
        />
      </DataTableToolbar>
      <DataTable
        label={t('admin.logs.accounts')}
        density="compact"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        phoneRow={(row) => (
          <AppLink to="/admin/logs" search={{ owner: row.id }} className="flex min-w-0 items-center gap-3 px-4 py-3.5">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="break-all type-item text-foreground">{row.email}</span>
              <span className="text-pretty type-meta text-muted-foreground">{`${t('admin.logs.entries', { count: row.entries })} · ${t('admin.logs.lastAt', { date: when(row.lastReceivedAt) })}`}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
          </AppLink>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={`${t('admin.logs.empty')} ${t('admin.logs.emptyHint')}`}
        errorLabel={t('admin.logs.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.logs.accountsNoun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
    </AdminPageShell>
  )
}

export interface LogEntriesViewProps extends TableProps<ClientLogRow> {
  account: ClientLogAccount | null
  histogram: LogsHistogram | null
  viewing: ClientLogRow | null
  onView: (row: ClientLogRow | null) => void
  onOnlyVersion: (version: string) => void
}

export function LogEntriesView(props: LogEntriesViewProps) {
  const t = useT()
  const when = useWhen()
  const { formatDate } = useIntl()
  const { status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, account, histogram, viewing, onView } = props
  const selectedHour = logHourOf(query) !== null ? (query.filters.hour ?? null) : null
  const nav = useTableRowNavigation({
    rows,
    selectedId: viewing?.id ?? null,
    getId: (row) => row.id,
    onSelect: (row) => onView(row),
    keyboard: viewing !== null,
  })
  const levelWord: Record<ClientLogLevel, MessageId> = { error: 'admin.logs.level.error', warn: 'admin.logs.level.warn', info: 'admin.logs.level.info' }
  const offline = (row: ClientLogRow) => row.context.online === false
  const viewLabel = (row: ClientLogRow) => `${t('admin.logs.showDetails')}: ${when(row.occurredAt)}`
  const viewButton = (row: ClientLogRow) => (
    <Button variant="ghost" size="icon-sm" aria-label={viewLabel(row)} onClick={() => onView(row)}>
      <EyeIcon aria-hidden="true" />
    </Button>
  )
  const level = (row: ClientLogRow) => (
    <span className="flex flex-wrap gap-1.5">
      <Badge variant={LEVEL_BADGE[row.level]}>{t(levelWord[row.level])}</Badge>
      {offline(row) ? (
        <Badge variant="outline">
          <WifiOffIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.logs.offline')}
        </Badge>
      ) : null}
    </span>
  )
  const columns: DataTableColumn<ClientLogRow>[] = [
    { id: 'time', header: t('admin.logs.timeHeading'), sortKey: 'received', cell: (row) => <span className="tabular-nums">{when(row.occurredAt)}</span> },
    { id: 'level', header: t('admin.logs.levelFilter'), cell: level },
    { id: 'message', header: t('admin.logs.messageHeading'), cell: (row) => <span className="line-clamp-2 max-w-md min-w-48 break-words whitespace-normal">{row.message}</span> },
    { id: 'device', header: t('admin.logs.deviceFilter'), minWidth: 'xl', cell: (row) => <span className="text-muted-foreground">{deviceLabel(t, row.device)}</span> },
    { id: 'version', header: t('admin.logs.versionHeading'), minWidth: 'xl', cell: (row) => <span className="text-muted-foreground">{row.appVersion ?? '—'}</span> },
    { id: 'view', header: t('common.table.actions'), align: 'end', cell: (row) => viewButton(row) },
  ]
  const deviceItems = [{ value: null, label: t('admin.logs.deviceAll') }, ...(account?.devices ?? []).map((key) => ({ value: key, label: deviceLabel(t, key) }))]
  const version = query.filters.version
  const filterCount = Object.keys(query.filters).filter((id) => id !== 'owner' && id !== 'version').length
  const setFilter = (id: string, value: string | null) => {
    const filters = { ...query.filters }
    if (value === null) delete filters[id]
    else filters[id] = value
    onQueryChange({ filters })
  }
  const selectedHourLabel = selectedHour === null ? '' : formatDate(selectedHour, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return (
    <AdminPageShell measure="wide" density="compact">
      <AppLink to="/admin/logs" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
        <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.logs.allAccounts')}
      </AppLink>
      <Header titleOnPhone title={account?.email ?? t('admin.logs.title')} subtitle={account === null ? t('admin.logs.accountGone') : t('admin.logs.entries', { count: account.entries })} onRefresh={onRetry} />
      {histogram !== null ? (
        <LogsHistogramStrip
          histogram={histogram}
          selectedHour={selectedHour}
          onSelectHour={(hour) => setFilter('hour', hour)}
        />
      ) : null}
      <DataTableToolbar search={null} activeCount={filterCount} onClear={filterCount > 0 ? onClear : undefined}>
        <ScopeFilters query={query} onQueryChange={onQueryChange} />
        <DataTableFilter label={t('admin.logs.deviceFilter')} value={query.filters.device ?? null} items={deviceItems} onChange={(value) => setFilter('device', value)} />
      </DataTableToolbar>
      {version === undefined && selectedHour === null ? null : (
        <ActionGroup className="self-start">
          {version === undefined ? null : (
            <Button variant="secondary" size="sm" onClick={() => setFilter('version', null)}>
              <XIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.logs.clearVersion', { version })}
            </Button>
          )}
          {selectedHour === null ? null : (
            <Button variant="secondary" size="sm" onClick={() => setFilter('hour', null)}>
              <XIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.logs.clearHour', { hour: selectedHourLabel })}
            </Button>
          )}
        </ActionGroup>
      )}
      <DataTable
        label={t('admin.logs.title')}
        density="compact"
        activeRowKey={viewing?.id ?? null}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        phoneRow={(row) => (
          <div className="flex min-w-0 items-start gap-3 px-4 py-3">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              {level(row)}
              <span className="line-clamp-2 type-body break-words text-foreground">{row.message}</span>
              <span className="text-pretty type-meta text-muted-foreground">{`${when(row.occurredAt)} · ${deviceLabel(t, row.device)}`}</span>
            </span>
            {viewButton(row)}
          </div>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={`${t('admin.logs.empty')} ${t('admin.logs.emptyHint')}`}
        errorLabel={t('admin.logs.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.logs.entriesNoun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      <LogEntryDetailsDialog
        viewing={viewing}
        version={version}
        when={when}
        nav={nav}
        onClose={() => onView(null)}
        onOnlyVersion={props.onOnlyVersion}
      />
    </AdminPageShell>
  )
}
