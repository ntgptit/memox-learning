import { CheckIcon, PencilIcon, PlusIcon, ShieldPlusIcon, Trash2Icon, XIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { PERMISSION_CODES } from '@/features/auth'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import type { TableState } from '@/shared/lib/table-state'
import { ActionGroup, adminPageVariants, AppLink, DataTable, DataTablePager, DataTableSearch, DataTableSort, DataTableToolbar, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { AdminRole, RoleHolder } from '../data/role-admin'
import { isSystemRole } from '../domain/role-permissions'
import { ROLES_TABLE } from '../domain/role-table'

import { useRoleName } from './use-role-name'

export interface RolesViewProps {
  rolesStatus: 'loading' | 'error' | 'ready'
  roles: readonly AdminRole[]
  role: string
  onRoleChange: (role: string) => void
  canChange: boolean
  holdersStatus: DataTableStatus
  holders: readonly RoleHolder[]
  total: number
  refreshing: boolean
  query: TableState
  onQueryChange: (change: Partial<TableState>) => void
  onRetryRoles: () => void
  onRetryHolders: () => void
  onGrant: () => void
  onRevoke: (holder: RoleHolder) => void
  canManageRoles: boolean
  canEditPermissions: boolean
  covered: boolean
  onDelete: () => void
  dialogs: ReactNode
}

interface PermissionsCardProps {
  role: string
  name: string
  current: AdminRole | undefined
  loading: boolean
  manage: boolean
  editable: boolean
  covered: boolean
  onDelete: () => void
}

function EditPermissionsLink({ role, name }: Pick<PermissionsCardProps, 'role' | 'name'>) {
  const t = useT()
  return (
    <AppLink to="/admin/roles/$code/edit" params={{ code: role }} aria-label={t('admin.roles.editPermissionsOf', { role: name })} className={buttonVariants({ variant: 'outline', size: 'sm', className: 'self-start' })}>
      <PencilIcon data-icon="inline-start" aria-hidden="true" />
      {t('admin.roles.editPermissions')}
    </AppLink>
  )
}

function RoleActions({ role, name, current, covered, onDelete }: Pick<PermissionsCardProps, 'role' | 'name' | 'current' | 'covered' | 'onDelete'>) {
  const t = useT()
  if (!covered) return <p className="text-pretty type-meta text-muted-foreground">{t('admin.roles.notCovered')}</p>
  if (current?.isSystem === true) return <EditPermissionsLink role={role} name={name} />
  return (
    <ActionGroup className="gap-2 md:w-auto">
      <AppLink to="/admin/roles/$code/edit" params={{ code: role }} aria-label={t('admin.roles.editRole', { role: name })} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
        <PencilIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.roles.edit')}
      </AppLink>
      <Button variant="ghost" size="sm" aria-label={t('admin.roles.deleteRole', { role: name })} onClick={onDelete}>
        <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        {t('admin.roles.delete')}
      </Button>
    </ActionGroup>
  )
}

function PermissionsCard({ role, name, current, loading, manage, editable, covered, onDelete }: PermissionsCardProps) {
  const t = useT()
  const permissions = current?.permissions ?? null
  const known = permissions !== null
  const custom = current !== undefined && !current.isSystem
  const note: MessageId | null = role === 'super_admin' ? 'admin.roles.superAdminNote' : role === 'admin' ? 'admin.roles.adminNote' : null
  return (
    <section aria-labelledby="role-permissions" className="flex min-w-0 flex-col gap-4 rounded-3xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="role-permissions" className="flex flex-col gap-0.5">
          <span className="type-meta text-muted-foreground">{t('admin.roles.permissions')}</span>{' '}
          <span data-free-name="" className="text-balance break-words type-heading text-foreground">{name}</span>
        </h2>
        {isSystemRole(role) ? <p className="text-pretty type-meta text-muted-foreground">{t(`admin.roles.description.${role}`)}</p> : null}
        {custom && current.description !== '' ? <p className="text-pretty type-meta text-muted-foreground">{current.description}</p> : null}
      </div>
      {editable && manage ? <RoleActions role={role} name={name} current={current} covered={covered} onDelete={onDelete} /> : null}
      {loading ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      ) : known ? (
        <ul className="flex flex-col gap-2">
          {PERMISSION_CODES.map((permission) => {
            const yes = permissions.includes(permission)
            const Icon = yes ? CheckIcon : XIcon
            return (
              <li key={permission} className="flex items-start gap-3">
                <Icon aria-hidden="true" className={yes ? 'mt-0.5 size-5 shrink-0 text-success' : 'mt-0.5 size-5 shrink-0 text-muted-foreground'} />
                <span className={yes ? 'type-body text-foreground' : 'type-body text-muted-foreground'}>
                  <span className="sr-only">{`${t(yes ? 'admin.roles.matrixYes' : 'admin.roles.matrixNo')}: `}</span>
                  {t(`admin.roles.permission.${permission}`)}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="type-body text-muted-foreground">{t('admin.roles.noPermissions')}</p>
      )}
      {note === null ? null : <p className="text-pretty type-meta text-muted-foreground">{t(note)}</p>}
    </section>
  )
}

export function RolesView(props: RolesViewProps) {
  const t = useT()
  const { formatDate, formatNumber } = useIntl()
  const roleName = useRoleName()
  const { rolesStatus, roles, role, onRoleChange, canChange, query, onQueryChange } = props
  const current = roles.find((entry) => entry.code === role)
  const name = roleName(current, role)
  const holderName = (holder: RoleHolder) => holder.displayName ?? holder.email
  const columns: DataTableColumn<RoleHolder>[] = [
    {
      id: 'account',
      header: t('admin.users.account'),
      sortKey: 'email',
      cell: (holder) => (
        <span className="flex min-w-0 flex-col">
          <AppLink to="/admin/users/$userId" params={{ userId: holder.id }} className="w-fit rounded-md type-item whitespace-nowrap text-foreground underline-offset-4 hover:underline">
            {holderName(holder)}
          </AppLink>
          {holder.displayName === null ? null : <span className="type-meta text-muted-foreground">{holder.email}</span>}
        </span>
      ),
    },
    { id: 'granted', header: t('admin.roles.grantedColumn'), sortKey: 'granted', cell: (holder) => <span className="tabular-nums">{formatDate(holder.grantedAt, { day: 'numeric', month: 'numeric', year: 'numeric' })}</span> },
    {
      id: 'actions',
      header: t('common.table.actions'),
      align: 'end',
      cell: (holder) => (
        <Button variant="ghost" size="sm" disabled={!canChange} aria-label={t('admin.roles.revokeFrom', { name: holderName(holder) })} onClick={() => props.onRevoke(holder)}>
          {t('admin.roles.revoke')}
        </Button>
      ),
    },
  ]
  const sortColumns = [
    { key: 'email', label: t('admin.users.account') },
    { key: 'granted', label: t('admin.roles.grantedColumn') },
  ]
  const sorted = query.sort.key !== ROLES_TABLE.defaultSort.key || query.sort.dir !== ROLES_TABLE.defaultSort.dir
  return (
    <div className={adminPageVariants({ density: 'compact' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.roles.title')}</h1>
          <p className="max-w-2xl text-pretty type-meta text-muted-foreground">{t('admin.roles.subtitle')}</p>
        </div>
        <ActionGroup className="gap-2 md:w-auto">
          {props.canManageRoles ? (
            <AppLink to="/admin/roles/new" className={buttonVariants({ variant: 'outline' })}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.roles.create')}
            </AppLink>
          ) : null}
          <Button onClick={props.onGrant}>
            <ShieldPlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.roles.grant')}
          </Button>
        </ActionGroup>
      </header>
      {rolesStatus === 'loading' ? (
        <Skeleton role="status" aria-label={t('common.loading')} className="h-11 w-full max-w-xl" />
      ) : rolesStatus === 'error' ? (
        <Alert variant="destructive">
          <AlertTitle>{t('admin.roles.loadFailed')}</AlertTitle>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={props.onRetryRoles}>
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <ToggleGroup aria-label={t('admin.roles.choose')} value={[role]} onValueChange={(value: string[]) => value[0] !== undefined && onRoleChange(value[0])} className="flex-wrap">
          {roles.map((entry) => (
            <ToggleGroupItem key={entry.code} value={entry.code}>
              {`${roleName(entry, entry.code)} · ${formatNumber(entry.holderCount)}`}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-12">
        <section aria-labelledby="role-holders" className="flex min-w-0 flex-col gap-4 xl:col-span-7">
          <h2 id="role-holders" className="text-balance type-heading text-foreground">
            {t('admin.roles.holdersOf', { role: name })}
          </h2>
          <DataTableToolbar
            search={<DataTableSearch value={query.search} label={t('admin.roles.search')} onSearch={(search) => onQueryChange({ search })} />}
            activeCount={sorted ? 1 : 0}
            onClear={query.search !== '' ? () => onQueryChange({ search: '' }) : undefined}
          >
            <DataTableSort columns={sortColumns} sort={query.sort} onSortChange={(sort) => onQueryChange({ sort })} />
          </DataTableToolbar>
          <DataTable
            label={t('admin.roles.holdersList')}
            density="compact"
            columns={columns}
            rows={props.holders}
            rowKey={(holder) => holder.id}
            phoneRow={(holder) => (
              <div className="flex min-w-0 items-center gap-3 px-4 py-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <AppLink to="/admin/users/$userId" params={{ userId: holder.id }} data-free-name="" className="flex min-h-11 items-center rounded-md text-balance break-words type-item text-foreground">
                    {holderName(holder)}
                  </AppLink>
                  <span className="text-pretty type-meta text-muted-foreground">{t('admin.roles.grantedAt', { date: formatDate(holder.grantedAt, { day: 'numeric', month: 'numeric', year: 'numeric' }) })}</span>
                </div>
                <Button variant="ghost" size="sm" disabled={!canChange} aria-label={t('admin.roles.revokeFrom', { name: holderName(holder) })} onClick={() => props.onRevoke(holder)}>
                  {t('admin.roles.revoke')}
                </Button>
              </div>
            )}
            status={props.holdersStatus}
            refreshing={props.refreshing}
            sort={query.sort}
            onSort={(key) => onQueryChange({ sort: { key, dir: query.sort.key === key && query.sort.dir === 'asc' ? 'desc' : 'asc' } })}
            emptyLabel={t('admin.roles.noHolders')}
            errorLabel={t('admin.roles.holdersFailed')}
            onRetry={props.onRetryHolders}
          />
          {props.holdersStatus === 'ready' && props.total > 0 ? (
            <DataTablePager page={query.page} size={query.size} total={props.total} noun={t('admin.roles.noun')} onPageChange={(page) => onQueryChange({ page })} onSizeChange={(size) => onQueryChange({ size })} />
          ) : null}
        </section>
        <div className="min-w-0 xl:col-span-5">
          <PermissionsCard role={role} name={name} current={current} loading={rolesStatus === 'loading'} manage={props.canManageRoles} editable={props.canEditPermissions} covered={props.covered} onDelete={props.onDelete} />
        </div>
      </div>
      {props.dialogs}
    </div>
  )
}
