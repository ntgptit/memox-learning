import { ChevronRightIcon, EyeIcon, UserPlusIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { adminPageVariants, AppLink, DataTable, DataTableFilter, DataTablePager, DataTableSearch, DataTableSort, DataTableToolbar, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { AdminUserRow } from '../data/user-admin'
import { USER_FILTER_ROLES, USER_STATUSES, USERS_TABLE, type AccountStatus } from '../domain/user-filter'

import { AccountRoles, AccountStatusBadge } from './account-badges'
import { UserQuickSheet } from './user-quick-sheet'

export { AccountRoles, AccountStatusBadge } from './account-badges'

const STATUS_LABEL: Readonly<Record<AccountStatus, MessageId>> = {
  active: 'admin.users.statuses.active',
  unconfirmed: 'admin.users.statuses.unconfirmed',
  deactivated: 'admin.users.statuses.deactivated',
}

export interface UsersViewProps {
  status: DataTableStatus
  rows: readonly AdminUserRow[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onClear: () => void
  onRetry: () => void
  onInvite: () => void
  roleNames: ReadonlyMap<string, string>
  dialog: ReactNode
}

function useSignInText() {
  const t = useT()
  const { formatDate } = useIntl()
  return (row: AdminUserRow) => (row.lastSignInAt === null ? t('admin.users.neverSignedIn') : formatDate(row.lastSignInAt, { day: 'numeric', month: 'numeric', year: 'numeric' }))
}

function NameCell({ row }: { row: AdminUserRow }) {
  return (
    <span className="flex min-w-0 flex-col">
      <AppLink to="/admin/users/$userId" params={{ userId: row.id }} data-free-name="" className="block w-fit min-w-40 rounded-md text-balance whitespace-normal type-label text-foreground underline-offset-4 hover:underline">
        {row.displayName ?? row.email}
      </AppLink>
      {row.displayName === null ? null : <span className="type-meta text-muted-foreground">{row.email}</span>}
    </span>
  )
}

export function UsersView({ status, rows, total, refreshing, query, onQueryChange, onClear, onRetry, onInvite, roleNames, dialog }: UsersViewProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const [inspectId, setInspectId] = useState<string | null>(null)
  const signIn = useSignInText()
  const created = (row: AdminUserRow) => formatDate(row.createdAt, { day: 'numeric', month: 'numeric', year: 'numeric' })
  const inspectButton = (row: AdminUserRow) => (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={t('admin.users.quickInspect', { name: row.displayName ?? row.email })}
      onClick={() => setInspectId(row.id)}
    >
      <EyeIcon aria-hidden="true" />
    </Button>
  )
  const columns: DataTableColumn<AdminUserRow>[] = [
    { id: 'name', header: t('admin.users.account'), sortKey: 'name', cell: (row) => <NameCell row={row} /> },
    {
      id: 'status',
      header: t('admin.users.statusFilter'),
      cell: (row) => (row.status === 'active' ? <span className="text-muted-foreground">{t('admin.users.statuses.active')}</span> : <AccountStatusBadge status={row.status} />),
    },
    { id: 'roles', header: t('admin.users.roleFilter'), cell: (row) => <AccountRoles roles={row.roles} isSuperAdmin={row.isSuperAdmin} names={roleNames} /> },
    { id: 'created', header: t('admin.users.createdAt'), sortKey: 'created', cell: (row) => <span className="tabular-nums">{created(row)}</span> },
    { id: 'signIn', header: t('admin.users.lastSignInLabel'), sortKey: 'last_sign_in', minWidth: 'xl', cell: (row) => <span className="tabular-nums">{signIn(row)}</span> },
    { id: 'inspect', header: '', align: 'end', cell: inspectButton },
  ]
  const roleItems = [{ value: null, label: t('admin.users.roles.all') }, ...USER_FILTER_ROLES.map((value) => ({ value, label: t(`admin.users.roles.${value}`) }))]
  const narrowed = query.search !== '' || Object.keys(query.filters).length > 0
  const sorted = query.sort.key !== USERS_TABLE.defaultSort.key || query.sort.dir !== USERS_TABLE.defaultSort.dir
  const sortColumns = columns.flatMap((column) => (column.sortKey === undefined ? [] : [{ key: column.sortKey, label: column.header }]))
  const activeStatus = query.filters.status ?? null
  const setFilter = (id: string, value: string | null) => {
    const filters = { ...query.filters }
    if (value === null) delete filters[id]
    else filters[id] = value
    onQueryChange({ filters })
  }
  return (
    <div className={adminPageVariants({ measure: 'wide', density: 'compact' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.users.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.users.subtitle')}</p>
        </div>
        <Button onClick={onInvite}>
          <UserPlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('admin.users.invite.open')}
        </Button>
      </header>
      <ToggleGroup
        variant="outline"
        size="sm"
        aria-label={t('admin.users.statusFilter')}
        value={[activeStatus ?? 'all']}
        onValueChange={(next: string[]) => {
          const picked = next.at(-1)
          if (picked === undefined || picked === 'all') setFilter('status', null)
          else setFilter('status', picked)
        }}
        className="flex-wrap"
      >
        <ToggleGroupItem value="all">{t('admin.users.statuses.all')}</ToggleGroupItem>
        {USER_STATUSES.map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {t(STATUS_LABEL[value])}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <DataTableToolbar
        search={<DataTableSearch value={query.search} label={t('admin.users.search')} onSearch={(search) => onQueryChange({ search })} />}
        activeCount={Object.keys(query.filters).length + (sorted ? 1 : 0)}
        onClear={narrowed ? onClear : undefined}
      >
        <DataTableFilter label={t('admin.users.roleFilter')} value={query.filters.role ?? null} items={roleItems} onChange={(value) => setFilter('role', value)} />
        <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
      </DataTableToolbar>
      <DataTable
        label={t('admin.users.title')}
        density="compact"
        activeRowKey={inspectId}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        phoneRow={(row, sort) => (
          <div className="flex w-full min-w-0 items-center gap-1 pr-2">
            <AppLink to="/admin/users/$userId" params={{ userId: row.id }} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span data-free-name="" className="text-pretty break-words type-item text-foreground">
                  {row.displayName ?? row.email}
                </span>
                {row.displayName === null ? null : <span className="truncate type-meta text-muted-foreground">{row.email}</span>}
                {sort?.key === 'created' ? <span className="type-meta text-muted-foreground">{t('admin.users.createdOn', { date: created(row) })}</span> : null}
                {sort?.key === 'last_sign_in' ? (
                  <span className="type-meta text-muted-foreground">{row.lastSignInAt === null ? t('admin.users.neverSignedIn') : t('admin.users.lastSignIn', { date: signIn(row) })}</span>
                ) : null}
                {row.status === 'active' && row.roles.length === 0 && !row.isSuperAdmin ? null : (
                  <span className="flex flex-wrap gap-1.5">
                    <AccountStatusBadge status={row.status} />
                    <AccountRoles roles={row.roles} isSuperAdmin={row.isSuperAdmin} names={roleNames} />
                  </span>
                )}
              </span>
              <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
            </AppLink>
            {inspectButton(row)}
          </div>
        )}
        status={status}
        refreshing={refreshing}
        sort={query.sort}
        onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
        emptyLabel={t('admin.users.empty')}
        errorLabel={t('admin.users.loadFailed')}
        onRetry={onRetry}
      />
      {status === 'ready' && total > 0 ? (
        <DataTablePager page={query.page} size={query.size} total={total} noun={t('admin.users.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
      ) : null}
      <UserQuickSheet rows={rows} selectedId={inspectId} onSelect={(row) => setInspectId(row?.id ?? null)} roleNames={roleNames} />
      {dialog}
    </div>
  )
}
