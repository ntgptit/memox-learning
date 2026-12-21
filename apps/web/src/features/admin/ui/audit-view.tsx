import { EyeIcon, RotateCcwIcon, XIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { useTableRowNavigation } from '@/shared/hooks/use-table-row-navigation'
import type { TableState } from '@/shared/lib/table-state'
import {
  DataTable,
  DataTableFilter,
  DataTablePager,
  DataTableRowFacts,
  DataTableRowView,
  DataTableSearch,
  DataTableSort,
  DataTableToolbar,
  type DataTableColumn,
  type DataTableStatus,
  adminPageVariants,
} from '@/shared/ui'

import type { AuditLogRow } from '../data/audit-log-reader'
import { AUDIT_ACTIONS, AUDIT_PERIODS, AUDIT_TABLE, isAuditAction, shortId } from '../domain/audit-log-filter'

export interface AuditViewProps {
  status: DataTableStatus
  rows: readonly AuditLogRow[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  viewing: AuditLogRow | null
  onView: (row: AuditLogRow | null) => void
}

function roleOf(row: AuditLogRow): string {
  const value = row.after?.role ?? row.before?.role
  return typeof value === 'string' ? value : ''
}

function valueText(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

function useAuditWords() {
  const t = useT()
  const { formatDate } = useIntl()
  return {
    when: (row: AuditLogRow) => formatDate(row.occurredAt, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric', year: 'numeric' }),
    actor: (row: AuditLogRow) => row.actorEmail ?? (row.actorId === null ? t('admin.audit.systemActor') : shortId(row.actorId)),
    action: (row: AuditLogRow) => {
      if (!isAuditAction(row.action)) return row.action
      const role = roleOf(row)
      const named = role === 'admin' || role === 'editor' || role === 'teacher' || role === 'super_admin' ? t(`admin.users.roles.${role}`) : role
      return t(`admin.audit.action.${row.action}`, { role: named })
    },
    target: (row: AuditLogRow) => (row.targetId === null ? row.targetType : row.targetType === 'user' ? t('admin.audit.target', { id: shortId(row.targetId) }) : `${row.targetType} ${shortId(row.targetId)}`),
  }
}

const STATUS_VALUES = new Set(['active', 'unconfirmed', 'deactivated'])
const ROLE_VALUES = new Set(['admin', 'editor', 'teacher', 'super_admin'])

function Values({ values }: { values: Record<string, unknown> | null }) {
  const t = useT()
  if (values === null || Object.keys(values).length === 0) return <>—</>
  const keyText = (key: string) => (key === 'status' ? t('admin.users.statusFilter') : key === 'role' ? t('admin.users.roleFilter') : key)
  const shown = (key: string, value: unknown) => {
    if (key === 'status' && typeof value === 'string' && STATUS_VALUES.has(value)) return t(`admin.users.statuses.${value as 'active'}`)
    if (key === 'role' && typeof value === 'string' && ROLE_VALUES.has(value)) return t(`admin.users.roles.${value as 'admin'}`)
    return valueText(value)
  }
  return (
    <span className="flex flex-col gap-1">
      {Object.entries(values).map(([key, value]) => (
        <span key={key} className="break-all">
          <span className="text-muted-foreground">{`${keyText(key)}: `}</span>
          {shown(key, value)}
        </span>
      ))}
    </span>
  )
}

export function AuditView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, viewing, onView }: AuditViewProps) {
  const t = useT()
  const { formatNumber } = useIntl()
  const words = useAuditWords()
  const nav = useTableRowNavigation({
    rows,
    selectedId: viewing === null ? null : String(viewing.id),
    getId: (row) => String(row.id),
    onSelect: (row) => onView(row),
    keyboard: viewing !== null,
  })
  const viewLabel = (row: AuditLogRow) => `${t('common.table.view')}: ${words.action(row)}, ${words.when(row)}`
  const viewButton = (row: AuditLogRow) => (
    <Button variant="ghost" size="sm" aria-label={viewLabel(row)} onClick={() => onView(row)}>
      <EyeIcon data-icon="inline-start" aria-hidden="true" />
      <span className="hidden xl:inline">{t('common.table.view')}</span>
    </Button>
  )
  const columns: DataTableColumn<AuditLogRow>[] = [
    { id: 'when', header: t('admin.audit.whenHeading'), sortKey: 'occurred', cell: (row) => <span className="tabular-nums">{words.when(row)}</span> },
    { id: 'actor', header: t('admin.audit.actorHeading'), sortKey: 'actor', cell: words.actor },
    { id: 'action', header: t('admin.audit.actionHeading'), sortKey: 'action', cell: (row) => <span className="block min-w-36 text-balance whitespace-normal text-foreground">{words.action(row)}</span> },
    { id: 'target', header: t('admin.audit.targetHeading'), minWidth: 'xl', cell: (row) => <span className="text-muted-foreground">{words.target(row)}</span> },
    { id: 'view', header: t('common.table.actions'), align: 'end', cell: viewButton },
  ]
  const actionItems = AUDIT_ACTIONS.map((value) => ({ value: value === 'all' ? null : value, label: t(`admin.audit.actions.${value}`) }))
  const periodItems = [{ value: null, label: t('admin.audit.periods.all') }, ...AUDIT_PERIODS.map((value) => ({ value, label: t(`admin.audit.periods.${value}`) }))]
  const setFilter = (id: string, value: string | null) => {
    const filters = { ...query.filters }
    if (value === null) delete filters[id]
    else filters[id] = value
    onQueryChange({ filters })
  }
  const target = query.filters.target
  const narrowed = query.search !== '' || Object.keys(query.filters).length > 0
  const sorted = query.sort.key !== AUDIT_TABLE.defaultSort.key || query.sort.dir !== AUDIT_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  return (
    <div className={adminPageVariants({ measure: 'wide', density: 'compact' })}>
      <header data-part="ph" className="flex flex-col items-start gap-3 xl:flex-row xl:items-end xl:justify-between xl:gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only md:max-lg:type-heading">{t('admin.audit.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.audit.description')}</p>
        </div>
        <Button variant="outline" onClick={onRetry}>
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.dash.refresh')}
        </Button>
      </header>
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.audit.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).filter((id) => id !== 'target').length + (sorted ? 1 : 0)}
        onClear={narrowed ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.audit.actionFilter')} value={query.filters.action ?? null} items={actionItems} onChange={(value) => setFilter('action', value)} />
        <DataTableFilter label={t('admin.audit.whenHeading')} value={query.filters.period ?? null} items={periodItems} onChange={(value) => setFilter('period', value)} />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      {target === undefined ? null : (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setFilter('target', null)}>
          <XIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.audit.clearTarget', { id: shortId(target) })}
        </Button>
      )}
      <DataTable
        label={t('admin.audit.title')}
        density="compact"
        activeRowKey={viewing === null ? null : String(viewing.id)}
        columns={columns}
        rows={rows}
        rowKey={(row) => String(row.id)}
        phoneRow={(row) => (
          <div className="flex min-w-0 items-center gap-3 px-4 py-3">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-pretty type-item text-foreground">{words.action(row)}</span>
              <span className="text-pretty break-words type-meta text-muted-foreground">{`${words.actor(row)} · ${words.when(row)}`}</span>
            </span>
            <Button variant="ghost" size="icon" aria-label={viewLabel(row)} onClick={() => onView(row)}>
              <EyeIcon aria-hidden="true" />
            </Button>
          </div>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={t('admin.audit.empty')}
        errorLabel={t('admin.audit.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.audit.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      <DataTableRowView
        open={viewing !== null}
        onOpenChange={(open) => !open && onView(null)}
        title={viewing === null ? '' : words.action(viewing)}
        description={viewing === null ? undefined : words.when(viewing)}
        navigation={
          viewing === null
            ? undefined
            : {
                hasPrev: nav.hasPrev,
                hasNext: nav.hasNext,
                onPrev: nav.goPrev,
                onNext: nav.goNext,
                prevLabel: t('admin.logs.prevEntry'),
                nextLabel: t('admin.logs.nextEntry'),
                positionLabel: `${formatNumber(nav.position)} / ${formatNumber(nav.total)}`,
              }
        }
      >
        {viewing === null ? null : (
          <DataTableRowFacts
            items={[
              { label: t('admin.audit.actorHeading'), value: words.actor(viewing) },
              { label: t('admin.audit.targetHeading'), value: words.target(viewing) },
              { label: t('admin.users.reason'), value: viewing.reason ?? '—' },
              { label: t('admin.audit.beforeHeading'), value: <Values values={viewing.before} /> },
              { label: t('admin.audit.afterHeading'), value: <Values values={viewing.after} /> },
            ]}
          />
        )}
      </DataTableRowView>
    </div>
  )
}
