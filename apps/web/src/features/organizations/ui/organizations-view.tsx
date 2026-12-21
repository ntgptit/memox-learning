import { BuildingIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { adminPageVariants, AppLink, DataTable, DataTableFilter, DataTablePager, DataTableSearch, DataTableSort, DataTableToolbar, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { AdminOrgRow } from '../data/org-admin'
import { ORG_STATES, ORGS_TABLE, type OrgState } from '../domain/org-table'

export interface OrganizationsViewProps {
  status: DataTableStatus
  rows: readonly AdminOrgRow[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  onCreate: () => void
  dialog: ReactNode
}

export function OrgStateBadge({ status, hasActiveOwner }: { status: AdminOrgRow['status']; hasActiveOwner: boolean }) {
  const t = useT()
  if (status === 'suspended') return <Badge variant="outline">{t('admin.orgs.status.suspended')}</Badge>
  if (!hasActiveOwner) return <Badge variant="secondary">{t('admin.orgs.noActiveOwner')}</Badge>
  return null
}

function ownerLine(row: AdminOrgRow, t: ReturnType<typeof useT>) {
  const names = row.owners.map((owner) => owner.displayName ?? owner.email).join(', ')
  return row.owners.length === 0 ? t('admin.orgs.noActiveOwner') : t('admin.orgs.ownerLine', { names })
}

export function OrganizationsView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, onCreate, dialog }: OrganizationsViewProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const stateLabel: Record<OrgState, string> = { active: t('admin.orgs.status.active'), suspended: t('admin.orgs.status.suspended'), no_owner: t('admin.orgs.noActiveOwner') }
  const columns: DataTableColumn<AdminOrgRow>[] = [
    {
      id: 'name',
      header: t('admin.orgs.name'),
      sortKey: 'name',
      cell: (row) => (
        <AppLink to="/admin/organizations/$orgId" params={{ orgId: row.id }} data-free-name="" className="block w-fit min-w-32 rounded-md text-balance whitespace-normal type-item text-foreground underline-offset-4 hover:underline">
          {row.name}
        </AppLink>
      ),
    },
    { id: 'owners', header: t('admin.orgs.owners'), cell: (row) => <span data-free-name="" className="block min-w-28 text-balance whitespace-normal text-muted-foreground">{row.owners.length === 0 ? '—' : row.owners.map((owner) => owner.displayName ?? owner.email).join(', ')}</span> },
    { id: 'state', header: t('admin.users.statusFilter'), cell: (row) => <OrgStateBadge status={row.status} hasActiveOwner={row.hasActiveOwner} /> },
    { id: 'members', header: t('admin.orgs.tab.members'), sortKey: 'members', align: 'end', minWidth: 'xl', cell: (row) => row.memberCount },
    { id: 'created', header: t('admin.users.createdAt'), sortKey: 'created', cell: (row) => <span className="tabular-nums">{formatDate(row.createdAt, { day: 'numeric', month: 'numeric', year: 'numeric' })}</span> },
  ]
  const stateItems = [{ value: null, label: t('admin.orgs.allStates') }, ...ORG_STATES.map((value) => ({ value, label: stateLabel[value] }))]
  const narrowed = query.search !== '' || Object.keys(query.filters).length > 0
  const sorted = query.sort.key !== ORGS_TABLE.defaultSort.key || query.sort.dir !== ORGS_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  return (
    <div className={adminPageVariants({ density: 'compact' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.orgs.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.orgs.subtitle')}</p>
        </div>
        <Button onClick={onCreate}>
          <BuildingIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.orgs.create.open')}
        </Button>
      </header>
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.orgs.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={narrowed ? onClear : undefined}
      >
        <DataTableFilter
          label={t('admin.users.statusFilter')}
          value={query.filters.state ?? null}
          items={stateItems}
          onChange={(value) => onQueryChange({ filters: value === null ? {} : { state: value } })}
        />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      <DataTable
        label={t('admin.orgs.title')}
        density="compact"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        phoneRow={(row, sort) => (
          <AppLink to="/admin/organizations/$orgId" params={{ orgId: row.id }} className="flex w-full min-w-0 items-center gap-3 px-4 py-3.5">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-pretty type-item text-foreground">{row.name}</span>
              <span className="text-pretty type-meta text-muted-foreground">{`${ownerLine(row, t)} · ${t('admin.orgs.memberCount', { count: row.memberCount })}`}</span>
              {sort?.key === 'created' ? <span className="type-meta text-muted-foreground">{t('admin.orgs.since', { date: formatDate(row.createdAt, { day: 'numeric', month: 'numeric', year: 'numeric' }) })}</span> : null}
              {row.status === 'active' && row.hasActiveOwner ? null : (
                <span className="flex flex-wrap gap-1.5">
                  <OrgStateBadge status={row.status} hasActiveOwner={row.hasActiveOwner} />
                </span>
              )}
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
          </AppLink>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={t('admin.orgs.empty')}
        errorLabel={t('admin.orgs.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.orgs.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      {dialog}
    </div>
  )
}
